require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { Server: SocketServer } = require('socket.io');
const jwt = require('jsonwebtoken');
const { initDb, getDb, saveDb } = require('./database');

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;
const SECRET = process.env.JWT_SECRET || 'nightingale_secret_2024';

// ── Socket.IO ─────────────────────────────────────────────────────────────
const io = new SocketServer(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  transports: ['websocket', 'polling'],
});

// Online users map: userId -> socketId
const onlineUsers = new Map();

io.use((socket, next) => {
  const token = socket.handshake.auth?.token || socket.handshake.query?.token;
  if (!token) return next(new Error('No token'));
  try {
    const payload = jwt.verify(token, SECRET);
    socket.user = payload;
    next();
  } catch {
    next(new Error('Invalid token'));
  }
});

io.on('connection', (socket) => {
  const uid = socket.user.id;
  onlineUsers.set(uid, socket.id);
  io.emit('user_online', { userId: uid });

  // Join personal room
  socket.join(`user_${uid}`);

  // Join chat room
  socket.on('join_chat', ({ chatId }) => {
    socket.join(`chat_${chatId}`);
  });

  // Send message
  socket.on('send_message', async ({ chatId, content }) => {
    try {
      const db = getDb();
      const chat = db.queryOne('SELECT * FROM chats WHERE id=?', [chatId]);
      if (!chat) return;
      const r = db.runQuery(
        'INSERT INTO messages (chat_id, sender_id, content) VALUES (?,?,?)',
        [chatId, uid, content]
      );
      saveDb();
      const msg = { id: r.lastInsertRowid, chat_id: chatId, sender_id: uid, content, created_at: new Date().toISOString() };
      io.to(`chat_${chatId}`).emit('new_message', msg);
      db.runQuery('UPDATE chats SET last_message_at=datetime("now"), last_message=? WHERE id=?', [content, chatId]);
      saveDb();
    } catch (e) { console.error('WS send_message error:', e.message); }
  });

  // Typing indicator
  socket.on('get_online_list', () => {
    socket.emit('online_list', Array.from(onlineUsers.keys()));
  });

  socket.on('typing', ({ chatId }) => {
    socket.to(`chat_${chatId}`).emit('user_typing', { userId: uid, chatId });
  });

  socket.on('disconnect', () => {
    onlineUsers.delete(uid);
    io.emit('user_offline', { userId: uid });
  });
});

// Expose io to routes
app.set('io', io);
app.set('onlineUsers', onlineUsers);

// ── Middleware ────────────────────────────────────────────────────────────
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true }));

const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', express.static(uploadDir));

// ── Routes ────────────────────────────────────────────────────────────────
initDb().then(() => {
  app.use('/api/upload',        require('./routes/upload'));
  app.use('/api/auth',          require('./routes/auth'));
  app.use('/api/users',         require('./routes/users'));
  app.use('/api/products',      require('./routes/products'));
  app.use('/api/orders',        require('./routes/orders'));
  app.use('/api/cart',          require('./routes/cart'));
  app.use('/api/chats',         require('./routes/chats'));
  app.use('/api/measurements',  require('./routes/measurements'));
  app.use('/api/notifications', require('./routes/notifications'));
  app.use('/api/requests',      require('./routes/requests'));
  app.use('/api/admin',         require('./routes/admin'));
  app.use('/api/executor',      require('./routes/executor'));
  app.use('/api/dealer',        require('./routes/dealer'));

  // Middleware: обновляем last_seen при каждом запросе
  app.use('/api', (req, res, next) => {
    if (req.user?.id) {
      try {
        const db = getDb();
        db.runQuery("UPDATE users SET last_seen=datetime('now') WHERE id=?", [req.user.id]);
      } catch {}
    }
    next();
  });

  app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString(), online: onlineUsers.size }));

  const frontendDist = path.join(__dirname, '..', '..', 'frontend', 'dist');
  if (fs.existsSync(frontendDist)) {
    app.use(express.static(frontendDist));
    app.get('*', (req, res) => {
      if (!req.path.startsWith('/api')) res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Ошибка сервера', details: err.message });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`🦅 NIGHTINGALE EMPIRE на порту ${PORT} (WebSocket ready)`);
  });
}).catch(e => { console.error('DB init error:', e); process.exit(1); });