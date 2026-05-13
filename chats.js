const router = require('express').Router();
const { getDb } = require('../database');
const { requireAuth } = require('../middleware/auth');

// GET /api/chats — список чатов
router.get('/', requireAuth, (req, res) => {
  const db = getDb();
  const { filter } = req.query;
  let rows = db.queryAll(`
    SELECT c.*, cp.is_pinned, cp.is_hidden,
           (SELECT COUNT(*) FROM messages m WHERE m.chat_id=c.id AND m.is_read=0 AND m.sender_id!=?) as unread
    FROM chats c
    JOIN chat_participants cp ON cp.chat_id=c.id AND cp.user_id=?
    WHERE cp.is_hidden=0
    ORDER BY cp.is_pinned DESC, c.created_at DESC
  `, [req.user.id, req.user.id]);

  // Добавить участника (второй пользователь в прямом чате)
  rows = rows.map(chat => {
    const parts = db.queryAll(`
      SELECT u.id, u.username, u.avatar_url FROM chat_participants cp
      JOIN users u ON u.id=cp.user_id WHERE cp.chat_id=? AND cp.user_id!=?
    `, [chat.id, req.user.id]);
    const lastMsg = db.queryOne('SELECT * FROM messages WHERE chat_id=? ORDER BY created_at DESC LIMIT 1', [chat.id]);
    return { ...chat, participants: parts, last_message: lastMsg };
  });

  res.json({ chats: rows });
});

// POST /api/chats — создать/найти прямой чат
router.post('/', requireAuth, (req, res) => {
  const db = getDb();
  const { target_user_id, type = 'direct', title } = req.body;

  if (type === 'direct' && target_user_id) {
    // Найти существующий
    const existing = db.queryOne(`
      SELECT c.id FROM chats c
      JOIN chat_participants cp1 ON cp1.chat_id=c.id AND cp1.user_id=?
      JOIN chat_participants cp2 ON cp2.chat_id=c.id AND cp2.user_id=?
      WHERE c.type='direct'
    `, [req.user.id, target_user_id]);
    if (existing) return res.json({ chat_id: existing.id });
  }

  const r = db.runQuery('INSERT INTO chats (type,title,created_by,is_broadcast) VALUES (?,?,?,?)',
    [type, title||null, req.user.id, type==='broadcast'?1:0]);
  const chatId = r.lastInsertRowid;
  db.runQuery('INSERT INTO chat_participants (chat_id,user_id) VALUES (?,?)', [chatId, req.user.id]);
  if (target_user_id) {
    db.runQuery('INSERT OR IGNORE INTO chat_participants (chat_id,user_id) VALUES (?,?)', [chatId, target_user_id]);
  }
  res.json({ chat_id: chatId });
});

// POST /api/chats/join — присоединиться к чату по ID (admin)
router.post('/join', requireAuth, (req, res) => {
  const db = getDb();
  const { chat_id } = req.body;
  const chat = db.queryOne('SELECT * FROM chats WHERE id=?', [chat_id]);
  if (!chat) return res.status(404).json({ error: 'Чат не найден' });
  db.runQuery('INSERT OR IGNORE INTO chat_participants (chat_id,user_id) VALUES (?,?)', [chat_id, req.user.id]);
  res.json({ success: true });
});

// GET /api/chats/:id/messages
router.get('/:id/messages', requireAuth, (req, res) => {
  const db = getDb();
  const part = db.queryOne('SELECT * FROM chat_participants WHERE chat_id=? AND user_id=?', [req.params.id, req.user.id]);
  if (!part) return res.status(403).json({ error: 'Нет доступа' });
  const messages = db.queryAll(`
    SELECT m.*, u.username as sender_name, u.avatar_url as sender_avatar
    FROM messages m JOIN users u ON u.id=m.sender_id
    WHERE m.chat_id=? ORDER BY m.created_at ASC
  `, [req.params.id]);
  // Отметить как прочитанные
  db.runQuery('UPDATE messages SET is_read=1 WHERE chat_id=? AND sender_id!=?', [req.params.id, req.user.id]);
  res.json({ messages });
});

// POST /api/chats/:id/messages
router.post('/:id/messages', requireAuth, (req, res) => {
  const db = getDb();
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: 'Пустое сообщение' });
  const part = db.queryOne('SELECT * FROM chat_participants WHERE chat_id=? AND user_id=?', [req.params.id, req.user.id]);
  if (!part) return res.status(403).json({ error: 'Нет доступа' });

  const chat = db.queryOne('SELECT * FROM chats WHERE id=?', [req.params.id]);
  // Рассылка
  if (chat?.is_broadcast && req.user.role === 'admin') {
    const target = chat.broadcast_target || 'all';
    let userQuery = 'SELECT id FROM users WHERE is_active=1';
    if (target !== 'all') { userQuery += ` AND role='${target}'`; }
    const users = db.queryAll(userQuery);
    for (const u of users) {
      db.runQuery('INSERT INTO notifications (user_id,type,title,body) VALUES (?,?,?,?)',
        [u.id, 'broadcast', 'Сообщение администратора', content]);
    }
  }

  const r = db.runQuery('INSERT INTO messages (chat_id,sender_id,content) VALUES (?,?,?)',
    [req.params.id, req.user.id, content]);

  // Обновить last_message чата
  db.runQuery('UPDATE chats SET last_message=?, last_message_at=datetime("now") WHERE id=?', [content, req.params.id]);

  // Отправить через WebSocket
  const io = req.app.get('io');
  if (io) {
    const msg = {
      id: r.lastInsertRowid, chat_id: +req.params.id,
      sender_id: req.user.id, sender_name: req.user.username,
      content, created_at: new Date().toISOString(), is_read: 0
    };
    io.to(`chat_${req.params.id}`).emit('new_message', msg);
  }

  res.json({ success: true, id: r.lastInsertRowid });
});

// PUT /api/chats/:id/pin
router.put('/:id/pin', requireAuth, (req, res) => {
  const db = getDb();
  const { pinned } = req.body;
  db.runQuery('UPDATE chat_participants SET is_pinned=? WHERE chat_id=? AND user_id=?', [pinned?1:0, req.params.id, req.user.id]);
  res.json({ success: true });
});

// DELETE /api/chats/:id — скрыть чат
router.delete('/:id', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery('UPDATE chat_participants SET is_hidden=1 WHERE chat_id=? AND user_id=?', [req.params.id, req.user.id]);
  res.json({ success: true });
});

// POST /api/chats/broadcast — создать рассылку (admin)
router.post('/broadcast', requireAuth, (req, res) => {
  const db = getDb();
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Нет доступа' });
  const { target, content } = req.body;
  const validTargets = ['all','buyer','executor','dealer'];
  const broadcastTarget = validTargets.includes(target) ? target : 'all';
  let userQuery = 'SELECT id FROM users WHERE is_active=1';
  if (broadcastTarget !== 'all') userQuery += ` AND role='${broadcastTarget}'`;
  const users = db.queryAll(userQuery);
  for (const u of users) {
    db.runQuery('INSERT INTO notifications (user_id,type,title,body) VALUES (?,?,?,?)',
      [u.id, 'broadcast', 'Рассылка от администратора', content]);
  }
  res.json({ success: true, sent_to: users.length });
});

// POST /api/chats/seed — тестовые чаты (dev)
router.post('/seed', requireAuth, (req, res) => {
  const db = getDb();
  const userId = req.user.id;
  const admin = db.queryOne('SELECT id FROM users WHERE role="admin" LIMIT 1');
  const executors = db.queryAll('SELECT id, username FROM users WHERE role="executor" LIMIT 3');

  // Чат с админом
  if (admin) {
    try {
      const chatR = db.runQuery('INSERT INTO chats (type,title,created_by) VALUES ("direct","Чат с администратором",?)', [userId]);
      db.runQuery('INSERT INTO chat_participants (chat_id,user_id) VALUES (?,?)', [chatR.lastInsertRowid, userId]);
      db.runQuery('INSERT OR IGNORE INTO chat_participants (chat_id,user_id) VALUES (?,?)', [chatR.lastInsertRowid, admin.id]);
      db.runQuery('INSERT INTO messages (chat_id,sender_id,content) VALUES (?,?,?)',
        [chatR.lastInsertRowid, admin.id, '🦅 Привет! Это чат с администратором.']);
    } catch {}
  }

  // Чаты с исполнителями
  executors.forEach(ex => {
    try {
      const chatR = db.runQuery('INSERT INTO chats (type,title,created_by) VALUES ("direct",?,?)', [`Чат с ${ex.username}`, userId]);
      db.runQuery('INSERT INTO chat_participants (chat_id,user_id) VALUES (?,?)', [chatR.lastInsertRowid, userId]);
      db.runQuery('INSERT OR IGNORE INTO chat_participants (chat_id,user_id) VALUES (?,?)', [chatR.lastInsertRowid, ex.id]);
      db.runQuery('INSERT INTO messages (chat_id,sender_id,content) VALUES (?,?,?)',
        [chatR.lastInsertRowid, ex.id, `Привет! Я ${ex.username}, готов обсудить заказ.`]);
    } catch {}
  });

  // Тестовый чат заказа
  try {
    const orderChatR = db.runQuery('INSERT INTO chats (type,title,created_by,is_order_room) VALUES ("order","Заказ #1",?,1)', [userId]);
    db.runQuery('INSERT INTO chat_participants (chat_id,user_id) VALUES (?,?)', [orderChatR.lastInsertRowid, userId]);
    if (executors.length > 0) {
      db.runQuery('INSERT OR IGNORE INTO chat_participants (chat_id,user_id) VALUES (?,?)', [orderChatR.lastInsertRowid, executors[0].id]);
    }
    db.runQuery('INSERT INTO messages (chat_id,sender_id,content) VALUES (?,?,?)',
      [orderChatR.lastInsertRowid, userId, 'Создана комната заказа #1']);
  } catch {}

  res.json({ success: true });
});

module.exports = router;