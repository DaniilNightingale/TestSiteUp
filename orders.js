const router = require('express').Router();
const { getDb } = require('../database');
const { requireAuth, requireRole } = require('../middleware/auth');

// ─── GET /api/orders ──────────────────────────────────────────────────────
router.get('/', requireAuth, (req, res) => {
  const db = getDb();
  const { status, page = 1, limit = 20, buyer_id } = req.query;
  let where = 'WHERE 1=1';
  const params = [];
  if (req.user.role === 'buyer') { where += ' AND o.buyer_id=?'; params.push(req.user.id); }
  else if (req.user.role === 'executor') { where += ' AND oi.executor_id=?'; params.push(req.user.id); }
  else if (req.user.role !== 'admin') { where += ' AND o.buyer_id=?'; params.push(req.user.id); }
  if (status) { where += ' AND o.status=?'; params.push(status); }
  if (buyer_id && req.user.role === 'admin') { where += ' AND o.buyer_id=?'; params.push(+buyer_id); }
  const offset = (page - 1) * limit;

  let joinSql = '';
  if (req.user.role === 'executor') joinSql = 'JOIN order_items oi ON oi.order_id=o.id';

  const orders = db.queryAll(`
    SELECT DISTINCT o.*, u.username as buyer_name,
      (SELECT oi2.executor_id FROM order_items oi2 WHERE oi2.order_id=o.id LIMIT 1) as executor_id,
      (SELECT eu.username FROM order_items oi2 JOIN users eu ON eu.id=oi2.executor_id WHERE oi2.order_id=o.id LIMIT 1) as executor_name
    FROM orders o
    JOIN users u ON u.id=o.buyer_id
    ${joinSql}
    ${where} ORDER BY o.created_at DESC LIMIT ? OFFSET ?
  `, [...params, +limit, offset]);
  res.json({ orders });
});

// GET /api/orders/:id
router.get('/:id', requireAuth, (req, res) => {
  const db = getDb();
  const order = db.queryOne('SELECT o.*,u.username as buyer_name FROM orders o JOIN users u ON u.id=o.buyer_id WHERE o.id=?', [req.params.id]);
  if (!order) return res.status(404).json({ error: 'Не найден' });
  const items = db.queryAll(`
    SELECT oi.*, p.name as product_name, u.username as executor_name
    FROM order_items oi
    LEFT JOIN products p ON p.id=oi.product_id
    LEFT JOIN users u ON u.id=oi.executor_id
    WHERE oi.order_id=?
  `, [order.id]);
  res.json({ order, items });
});

// POST /api/orders — создать из корзины
router.post('/', requireAuth, (req, res) => {
  const db = getDb();
  const { promo_code, guarantee_executor, guarantee_delivery, notes } = req.body;

  // Получить корзину
  const cartItems = db.queryAll(`
    SELECT ci.*, p.name, pv.price as variant_price, pv.executor_id
    FROM cart_items ci
    LEFT JOIN products p ON p.id=ci.product_id
    LEFT JOIN product_variants pv ON pv.id=ci.variant_id
    WHERE ci.user_id=?
  `, [req.user.id]);

  if (!cartItems.length) return res.status(400).json({ error: 'Корзина пуста' });

  const ps = db.queryOne('SELECT * FROM payment_settings LIMIT 1');
  const coeff = parseFloat(db.queryOne("SELECT value FROM price_settings WHERE key='price_coefficient'")?.value || 1);
  const gExec = parseFloat(ps?.guarantee_executor_percent || 5) / 100;
  const gDel = parseFloat(ps?.guarantee_delivery_percent || 3) / 100;

  let total = cartItems.reduce((s, ci) => s + (ci.variant_price || 0) * ci.quantity * coeff, 0);
  let discount = 0;

  // Промокод
  if (promo_code) {
    const promo = db.queryOne('SELECT * FROM promo_codes WHERE code=? AND is_active=1', [promo_code]);
    if (promo) {
      if (promo.discount_type === 'percent') discount = total * (promo.discount_value / 100);
      else discount = promo.discount_value;
      db.runQuery('UPDATE promo_codes SET used_count=used_count+1 WHERE id=?', [promo.id]);
      if (promo.max_uses && promo.used_count + 1 >= promo.max_uses) {
        db.runQuery('UPDATE promo_codes SET is_active=0 WHERE id=?', [promo.id]);
      }
    }
  }

  let final = total - discount;
  if (guarantee_executor) final += final * gExec;
  if (guarantee_delivery) final += final * gDel;

  const r = db.runQuery(
    `INSERT INTO orders (buyer_id,status,total_amount,discount_amount,final_amount,guarantee_executor,guarantee_delivery,promo_code,notes)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [req.user.id,'pending_payment',total,discount,final,guarantee_executor?1:0,guarantee_delivery?1:0,promo_code||null,notes||null]
  );
  const orderId = r.lastInsertRowid;

  for (const ci of cartItems) {
    db.runQuery(
      'INSERT INTO order_items (order_id,product_id,variant_id,executor_id,quantity,price,item_type) VALUES (?,?,?,?,?,?,?)',
      [orderId, ci.product_id, ci.variant_id, ci.executor_id, ci.quantity, ci.variant_price * coeff, 'product']
    );
  }

  // Очистить корзину
  db.runQuery('DELETE FROM cart_items WHERE user_id=?', [req.user.id]);
  // Уведомить админа
  const admin = db.queryOne("SELECT id FROM users WHERE role='admin' LIMIT 1");
  if (admin) {
    db.runQuery(`INSERT INTO notifications (user_id,type,title,body) VALUES (?,?,?,?)`,
      [admin.id, 'new_order', 'Новый заказ', `Заказ #${orderId} ожидает подтверждения оплаты`]);
  }
  res.json({ success: true, order_id: orderId });
});

// PUT /api/orders/:id/status
router.put('/:id/status', requireAuth, (req, res) => {
  const db = getDb();
  const { status } = req.body;
  const order = db.queryOne('SELECT * FROM orders WHERE id=?', [req.params.id]);
  if (!order) return res.status(404).json({ error: 'Не найден' });

  const allowedStatuses = ['pending_payment','paid','in_progress','completed','cancelled','received'];
  if (!allowedStatuses.includes(status)) return res.status(400).json({ error: 'Неверный статус' });

  // Покупатель может только пометить как получено
  if (req.user.role === 'buyer' && status !== 'received')
    return res.status(403).json({ error: 'Нет доступа' });

  db.runQuery('UPDATE orders SET status=?, updated_at=datetime("now") WHERE id=?', [status, req.params.id]);
  res.json({ success: true });
});

// PUT /api/orders/:id — редактировать (admin)
router.put('/:id', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { notes, status, city } = req.body;
  db.runQuery('UPDATE orders SET notes=COALESCE(?,notes), status=COALESCE(?,status), city=COALESCE(?,city), updated_at=datetime("now") WHERE id=?',
    [notes||null, status||null, city||null, req.params.id]);
  res.json({ success: true });
});

// DELETE /api/orders/:id (admin)
router.delete('/:id', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM orders WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

// ─── CUSTOM ORDERS (конструктор заказа) ───────────────────────────────────
router.get('/custom/list', requireAuth, (req, res) => {
  const db = getDb();
  let rows;
  if (req.user.role === 'buyer') {
    rows = db.queryAll('SELECT * FROM custom_orders WHERE buyer_id=? ORDER BY created_at DESC', [req.user.id]);
  } else if (req.user.role === 'executor') {
    rows = db.queryAll(`
      SELECT co.* FROM custom_orders co
      JOIN custom_order_executors coe ON coe.custom_order_id=co.id
      WHERE coe.executor_id=? ORDER BY co.created_at DESC
    `, [req.user.id]);
  } else {
    rows = db.queryAll('SELECT * FROM custom_orders ORDER BY created_at DESC');
  }
  res.json({ orders: rows });
});

router.post('/custom', requireAuth, (req, res) => {
  const db = getDb();
  const { title, description, use_own_model, need_modeling, model_product_id, reference_links, photo, executor_ids } = req.body;
  const r = db.runQuery(
    `INSERT INTO custom_orders (buyer_id,title,description,use_own_model,need_modeling,model_product_id,reference_links,photo)
     VALUES (?,?,?,?,?,?,?,?)`,
    [req.user.id, title||'Новый заказ', description||null, use_own_model?1:0, need_modeling?1:0, model_product_id||null, reference_links||null, photo||null]
  );
  const customId = r.lastInsertRowid;

  // Создать чат-комнату заказа
  const chatR = db.runQuery(
    `INSERT INTO chats (type, custom_order_id, name, created_by) VALUES ('order_room', ?, ?, ?)`,
    [customId, title || 'Комната заказа #' + customId, req.user.id]
  );
  const chatId = chatR.lastInsertRowid;
  db.runQuery('UPDATE custom_orders SET chat_id=? WHERE id=?', [chatId, customId]);

  // Добавить покупателя в участники чата
  db.runQuery('INSERT OR IGNORE INTO chat_participants (chat_id, user_id) VALUES (?,?)', [chatId, req.user.id]);

  if (executor_ids && executor_ids.length) {
    for (const eid of executor_ids.slice(0, 5)) {
      db.runQuery('INSERT INTO custom_order_executors (custom_order_id, executor_id) VALUES (?,?)', [customId, eid]);
      // Добавить исполнителя в чат
      db.runQuery('INSERT OR IGNORE INTO chat_participants (chat_id, user_id) VALUES (?,?)', [chatId, eid]);
      // Уведомить исполнителя
      db.runQuery('INSERT INTO notifications (user_id,type,title,body) VALUES (?,?,?,?)',
        [eid, 'new_custom_order', 'Новый индивидуальный заказ',
         `${req.user.username} приглашает вас в комнату заказа: "${title || 'Заказ #' + customId}"`]);
    }
  }

  // Системное сообщение в чат
  db.runQuery('INSERT INTO messages (chat_id, sender_id, content, is_system) VALUES (?,?,?,?)',
    [chatId, req.user.id, `Заказ создан. Участники приглашены к обсуждению.`, 1]);

  // Уведомить через WebSocket
  const io = req.app.get('io');
  if (io && executor_ids) {
    for (const eid of executor_ids) {
      io.to(`user_${eid}`).emit('new_custom_order', { chatId, customOrderId: customId, title: title || 'Новый заказ' });
    }
  }

  res.json({ success: true, id: customId, chatId });
});

router.get('/custom/:id', requireAuth, (req, res) => {
  const db = getDb();
  const co = db.queryOne('SELECT co.*, u.username as buyer_name FROM custom_orders co JOIN users u ON u.id=co.buyer_id WHERE co.id=?', [req.params.id]);
  if (!co) return res.status(404).json({ error: 'Не найден' });
  const executors = db.queryAll(`
    SELECT coe.*, u.username, u.avatar_url
    FROM custom_order_executors coe JOIN users u ON u.id=coe.executor_id
    WHERE coe.custom_order_id=?
  `, [co.id]);
  const messages = db.queryAll(`
    SELECT m.*, u.username as sender_name FROM custom_order_messages m
    JOIN users u ON u.id=m.sender_id WHERE m.custom_order_id=? ORDER BY m.created_at ASC
  `, [co.id]);
  res.json({ order: co, executors, messages });
});

router.post('/custom/:id/message', requireAuth, (req, res) => {
  const db = getDb();
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: 'Сообщение пустое' });
  db.runQuery('INSERT INTO custom_order_messages (custom_order_id,sender_id,content) VALUES (?,?,?)',
    [req.params.id, req.user.id, content]);
  res.json({ success: true });
});

router.put('/custom/:id/executor', requireAuth, (req, res) => {
  const db = getDb();
  const { tz, price, time_days, executor_id } = req.body;
  const now = new Date().toISOString();
  const lockUntil = new Date(Date.now() + 60000).toISOString();

  // Получаем заказ для проверки прав
  const co = db.queryOne('SELECT * FROM custom_orders WHERE id=?', [req.params.id]);
  if (!co) return res.status(404).json({ error: 'Заказ не найден' });

  const isBuyer   = co.buyer_id === req.user.id;
  const isAdmin   = req.user.role === 'admin';

  // Покупатель передаёт executor_id чей блок редактирует
  // Исполнитель редактирует только свой блок
  let targetExecId = req.user.id;
  if ((isBuyer || isAdmin) && executor_id) targetExecId = +executor_id;

  const coe = db.queryOne('SELECT * FROM custom_order_executors WHERE custom_order_id=? AND executor_id=?',
    [req.params.id, targetExecId]);
  if (!coe) return res.status(404).json({ error: 'Блок исполнителя не найден' });

  // Проверяем права: исполнитель может редактировать только свой блок
  if (!isBuyer && !isAdmin && coe.executor_id !== req.user.id)
    return res.status(403).json({ error: 'Нет доступа' });

  if (tz !== undefined) {
    // Проверка блокировки: блок заблокирован другим пользователем?
    if (coe.tz_locked_until && coe.tz_locked_until > now && coe.tz_locked_by !== req.user.id)
      return res.status(429).json({ error: 'Поле ТЗ заблокировано. Попробуйте через минуту.' });
    db.runQuery('UPDATE custom_order_executors SET tz=?, tz_locked_until=?, tz_locked_by=? WHERE id=?',
      [tz, lockUntil, req.user.id, coe.id]);
  }
  if (price !== undefined) {
    if (coe.price_locked_until && coe.price_locked_until > now && coe.price_locked_by !== req.user.id)
      return res.status(429).json({ error: 'Поле цены заблокировано. Попробуйте через минуту.' });
    db.runQuery('UPDATE custom_order_executors SET price=?, price_locked_until=?, price_locked_by=? WHERE id=?',
      [price, lockUntil, req.user.id, coe.id]);
  }
  if (time_days !== undefined) {
    // Срок — только исполнитель или admin
    if (!isAdmin && coe.executor_id !== req.user.id)
      return res.status(403).json({ error: 'Только исполнитель может менять срок' });
    if (coe.time_locked_until && coe.time_locked_until > now && coe.time_locked_by !== req.user.id)
      return res.status(429).json({ error: 'Поле срока заблокировано. Попробуйте через минуту.' });
    db.runQuery('UPDATE custom_order_executors SET time_days=?, time_locked_until=?, time_locked_by=? WHERE id=?',
      [time_days, lockUntil, req.user.id, coe.id]);
  }
  res.json({ success: true });
});

router.put('/custom/:id/confirm', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery('UPDATE custom_order_executors SET confirmed=1 WHERE custom_order_id=? AND executor_id=?',
    [req.params.id, req.user.id]);
  res.json({ success: true });
});

router.put('/custom/:id/refuse', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery('UPDATE custom_order_executors SET refused=1 WHERE custom_order_id=? AND executor_id=?',
    [req.params.id, req.user.id]);
  res.json({ success: true });
});

router.put('/custom/:id/start', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery("UPDATE custom_orders SET status='in_progress', updated_at=datetime('now') WHERE id=? AND buyer_id=?",
    [req.params.id, req.user.id]);
  res.json({ success: true });
});

// POST /api/orders/:id/review
router.post('/:id/review', requireAuth, (req, res) => {
  const db = getDb();
  const { target_executor_id, rating, comment, photo } = req.body;
  const order = db.queryOne('SELECT * FROM orders WHERE id=? AND buyer_id=?', [req.params.id, req.user.id]);
  if (!order) return res.status(404).json({ error: 'Заказ не найден' });
  const r = db.runQuery(
    'INSERT INTO reviews (order_id,reviewer_id,target_executor_id,rating,comment,photo) VALUES (?,?,?,?,?,?)',
    [req.params.id, req.user.id, target_executor_id, rating, comment||null, photo||null]
  );
  // Обновить портфолио
  let portfolio = db.queryOne('SELECT * FROM portfolio_items WHERE order_id=? AND executor_id=?', [req.params.id, target_executor_id]);
  if (!portfolio) {
    db.runQuery('INSERT INTO portfolio_items (executor_id,order_id) VALUES (?,?)', [target_executor_id, req.params.id]);
    portfolio = db.queryOne('SELECT * FROM portfolio_items WHERE order_id=? AND executor_id=?', [req.params.id, target_executor_id]);
  }
  db.runQuery('UPDATE portfolio_items SET buyer_rating=?,buyer_review=?,buyer_photo=?,review_id=? WHERE id=?',
    [rating, comment||null, photo||null, r.lastInsertRowid, portfolio.id]);
  // Обновить рейтинг исполнителя
  const avg = db.queryOne('SELECT AVG(rating) as avg, COUNT(*) as cnt FROM reviews WHERE target_executor_id=?', [target_executor_id]);
  db.runQuery('UPDATE executor_profiles SET rating=?, reviews_count=? WHERE user_id=?',
    [avg?.avg||0, avg?.cnt||0, target_executor_id]);
  res.json({ success: true });
});

// POST /api/orders/admin-create — создать заказ от имени админа
router.post('/admin-create', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { product_id, executor_id, buyer_id, notes, total_amount, city } = req.body;
  if (!buyer_id) return res.status(400).json({ error: 'Укажите ID заказчика' });
  const buyer = db.queryOne('SELECT id FROM users WHERE id=?', [+buyer_id]);
  if (!buyer) return res.status(404).json({ error: 'Заказчик не найден' });
  const product = product_id ? db.queryOne('SELECT * FROM products WHERE id=?', [+product_id]) : null;
  const title = product ? product.name : 'Заказ от администратора';
  const amount = parseFloat(total_amount) || 0;
  const r = db.runQuery(
    'INSERT INTO orders (buyer_id,title,status,total_amount,final_amount,notes,city,order_type) VALUES (?,?,?,?,?,?,?,?)',
    [+buyer_id, title, 'paid', amount, amount, notes||null, city||null, 'admin']
  );
  if (executor_id && product_id) {
    db.runQuery('INSERT INTO order_items (order_id,product_id,executor_id,price) VALUES (?,?,?,?)',
      [r.lastInsertRowid, +product_id, +executor_id, amount]);
  }
  res.json({ success: true, id: r.lastInsertRowid });
});

// ─── GET /api/orders/my ───────────────────────────────────────────────────
router.get('/my', requireAuth, (req, res) => {
  const db = getDb();
  const { search, status } = req.query;
  let where = 'WHERE (o.buyer_id=? OR oi.executor_id=?)';
  const params = [req.user.id, req.user.id];
  if (status) { where += ' AND o.status=?'; params.push(status); }
  if (search) { where += ' AND (o.id LIKE ? OR o.status LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  const orders = db.queryAll(`
    SELECT DISTINCT o.*, u.username as buyer_username
    FROM orders o
    LEFT JOIN order_items oi ON oi.order_id = o.id
    LEFT JOIN users u ON u.id = o.buyer_id
    ${where}
    ORDER BY o.created_at DESC
  `, params);
  res.json({ orders });
});

// ─── PUT /api/orders/:id/status ───────────────────────────────────────────
router.put('/:id/status', requireAuth, (req, res) => {
  const db = getDb();
  const { status } = req.body;
  const order = db.queryOne('SELECT * FROM orders WHERE id=?', [req.params.id]);
  if (!order) return res.status(404).json({ error: 'Не найден' });
  if (req.user.role !== 'admin' && order.buyer_id !== req.user.id)
    return res.status(403).json({ error: 'Нет доступа' });
  db.runQuery("UPDATE orders SET status=?, updated_at=datetime('now') WHERE id=?", [status, req.params.id]);
  res.json({ success: true });
});

// ─── DELETE /api/orders/:id ───────────────────────────────────────────────
router.delete('/:id', requireAuth, (req, res) => {
  const db = getDb();
  const order = db.queryOne('SELECT * FROM orders WHERE id=?', [req.params.id]);
  if (!order) return res.status(404).json({ error: 'Не найден' });
  if (req.user.role !== 'admin' && order.buyer_id !== req.user.id)
    return res.status(403).json({ error: 'Нет доступа' });
  db.runQuery('DELETE FROM orders WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

// ─── POST /api/orders/from-cart ───────────────────────────────────────────
router.post('/from-cart', requireAuth, async (req, res) => {
  const db = getDb();
  const { guarantee_executor, guarantee_delivery, promo_code, total } = req.body;
  const cartItems = db.queryAll('SELECT ci.*, pv.price, p.name as product_name FROM cart_items ci JOIN product_variants pv ON pv.id=ci.variant_id JOIN products p ON p.id=ci.product_id WHERE ci.user_id=?', [req.user.id]);
  if (cartItems.length === 0) return res.status(400).json({ error: 'Корзина пуста' });

  // Проверяем промокод
  let discount = 0;
  if (promo_code) {
    const promo = db.queryOne("SELECT * FROM promo_codes WHERE code=? AND (is_used=0 OR is_used IS NULL) AND (expires_at IS NULL OR date(expires_at)>=date('now'))", [promo_code]);
    if (promo) {
      if (promo.discount_type === 'percent') discount = (total * promo.discount) / 100;
      else discount = promo.discount;
      db.runQuery('UPDATE promo_codes SET is_used=1 WHERE id=?', [promo.id]);
    }
  }

  const r = db.runQuery(
    "INSERT INTO orders (buyer_id, status, total_price, notes, created_at) VALUES (?,?,?,?,datetime('now'))",
    [req.user.id, 'ждет оплаты', total - discount, `guarantee_executor:${guarantee_executor},guarantee_delivery:${guarantee_delivery}`]
  );
  const orderId = r.lastInsertRowid;

  // Добавляем позиции заказа
  for (const item of cartItems) {
    db.runQuery('INSERT INTO order_items (order_id, product_id, variant_id, quantity, price) VALUES (?,?,?,?,?)',
      [orderId, item.product_id, item.variant_id, item.quantity || 1, item.price]);
  }

  // Очищаем корзину
  db.runQuery('DELETE FROM cart_items WHERE user_id=?', [req.user.id]);

  // Уведомление администратору
  const admin = db.queryOne("SELECT id FROM users WHERE role='admin' LIMIT 1");
  if (admin) {
    db.runQuery("INSERT INTO notifications (user_id, title, body) VALUES (?,?,?)",
      [admin.id, 'Новый заказ ожидает оплаты', `Заказ #${orderId} от пользователя #${req.user.id}`]);
  }

  res.json({ success: true, order_id: orderId });
});

// POST /api/orders/custom/:id/complaint — жалоба администратору
router.post('/custom/:id/complaint', requireAuth, (req, res) => {
  const db = getDb();
  const { reason, need_refund } = req.body;
  if (!reason) return res.status(400).json({ error: 'Укажите причину' });
  const co = db.queryOne('SELECT * FROM custom_orders WHERE id=?', [req.params.id]);
  if (!co) return res.status(404).json({ error: 'Заказ не найден' });
  // Записываем в requests
  db.runQuery(
    `INSERT INTO requests (requester_id, request_type, type, title, body, status, custom_order_id)
     VALUES (?,?,?,?,?,?,?)`,
    [req.user.id, 'complaint', 'complaint',
     `Жалоба по заказу #${req.params.id}`,
     `${reason}${need_refund ? ' [Запрошен возврат средств]' : ''}`,
     'pending', req.params.id]
  );
  // Уведомить администратора
  const admin = db.queryOne("SELECT id FROM users WHERE role='admin' LIMIT 1");
  if (admin) {
    db.runQuery('INSERT INTO notifications (user_id,type,title,body) VALUES (?,?,?,?)',
      [admin.id, 'complaint',
       `Жалоба по заказу #${req.params.id}`,
       `От ${req.user.username}: ${reason}`]);
  }
  res.json({ success: true });
});

// PUT /api/orders/custom/:id/guarantee — установить/убрать гарантию
router.put('/custom/:id/guarantee', requireAuth, (req, res) => {
  const db = getDb();
  const { guarantee_percent } = req.body;
  const co = db.queryOne('SELECT * FROM custom_orders WHERE id=? AND buyer_id=?',
    [req.params.id, req.user.id]);
  if (!co) return res.status(404).json({ error: 'Не найден или нет доступа' });
  db.runQuery("UPDATE custom_orders SET guarantee_percent=?, updated_at=datetime('now') WHERE id=?",
    [parseFloat(guarantee_percent) || 0, req.params.id]);
  res.json({ success: true });
});

// PUT /api/orders/custom/:id/notes — сохранить пометки (только покупатель)
router.put('/custom/:id/notes', requireAuth, (req, res) => {
  const db = getDb();
  const { notes } = req.body;
  const co = db.queryOne('SELECT * FROM custom_orders WHERE id=? AND buyer_id=?',
    [req.params.id, req.user.id]);
  if (!co) return res.status(404).json({ error: 'Нет доступа' });
  const truncated = (notes || '').slice(0, 300);
  db.runQuery("UPDATE custom_orders SET notes=?, updated_at=datetime('now') WHERE id=?",
    [truncated, req.params.id]);
  res.json({ success: true });
});

// PUT /api/orders/custom/:id/work-status — статус работы исполнителя
// POST /api/orders/custom/:id/executor/add — добавить исполнителя (только покупатель)
router.post('/custom/:id/executor/add', requireAuth, (req, res) => {
  const db = getDb();
  const { executor_id } = req.body;
  if (!executor_id) return res.status(400).json({ error: 'Укажите ID исполнителя' });

  const co = db.queryOne('SELECT * FROM custom_orders WHERE id=?', [req.params.id]);
  if (!co) return res.status(404).json({ error: 'Заказ не найден' });

  // Только покупатель или admin
  if (co.buyer_id !== req.user.id && req.user.role !== 'admin')
    return res.status(403).json({ error: 'Нет доступа' });

  // Только в статусе discussion
  if (co.status !== 'discussion')
    return res.status(400).json({ error: 'Нельзя менять исполнителей после начала заказа' });

  // Проверяем лимит (макс 5)
  const count = db.queryOne('SELECT COUNT(*) as cnt FROM custom_order_executors WHERE custom_order_id=? AND refused=0', [req.params.id]);
  if ((count?.cnt || 0) >= 5)
    return res.status(400).json({ error: 'Максимум 5 исполнителей' });

  // Проверяем что исполнитель существует и имеет роль executor
  const executor = db.queryOne('SELECT id, username, role FROM users WHERE id=?', [+executor_id]);
  if (!executor || executor.role !== 'executor')
    return res.status(404).json({ error: 'Исполнитель не найден' });

  // Проверяем что не добавлен ранее
  const existing = db.queryOne('SELECT id FROM custom_order_executors WHERE custom_order_id=? AND executor_id=?',
    [req.params.id, +executor_id]);
  if (existing) {
    // Если отказался — восстанавливаем
    db.runQuery('UPDATE custom_order_executors SET refused=0, confirmed=0 WHERE custom_order_id=? AND executor_id=?',
      [req.params.id, +executor_id]);
  } else {
    db.runQuery('INSERT INTO custom_order_executors (custom_order_id, executor_id) VALUES (?,?)',
      [req.params.id, +executor_id]);
  }

  // Добавляем в чат
  if (co.chat_id) {
    db.runQuery('INSERT OR IGNORE INTO chat_participants (chat_id, user_id) VALUES (?,?)',
      [co.chat_id, +executor_id]);
  }

  // Уведомляем исполнителя
  db.runQuery('INSERT INTO notifications (user_id, type, title, body) VALUES (?,?,?,?)',
    [+executor_id, 'custom_order', 'Вас добавили в заказ',
     `${req.user.username} добавил вас в заказ "${co.title || '#' + req.params.id}"` ]);

  // WebSocket
  const io = req.app.get('io');
  if (io) io.to(`user_${executor_id}`).emit('new_custom_order', { customOrderId: +req.params.id });

  res.json({ success: true });
});

// DELETE /api/orders/custom/:id/executor/:eid — удалить исполнителя (покупатель)
router.delete('/custom/:id/executor/:eid', requireAuth, (req, res) => {
  const db = getDb();
  const co = db.queryOne('SELECT * FROM custom_orders WHERE id=?', [req.params.id]);
  if (!co) return res.status(404).json({ error: 'Заказ не найден' });

  if (co.buyer_id !== req.user.id && req.user.role !== 'admin')
    return res.status(403).json({ error: 'Нет доступа' });

  if (co.status !== 'discussion')
    return res.status(400).json({ error: 'Нельзя менять исполнителей после начала заказа' });

  db.runQuery('DELETE FROM custom_order_executors WHERE custom_order_id=? AND executor_id=?',
    [req.params.id, req.params.eid]);

  // Убираем из чата
  if (co.chat_id) {
    db.runQuery('DELETE FROM chat_participants WHERE chat_id=? AND user_id=?',
      [co.chat_id, req.params.eid]);
  }

  res.json({ success: true });
});

router.put('/custom/:id/work-status', requireAuth, (req, res) => {
  const db = getDb();
  const { work_status } = req.body;
  const validStatuses = ['waiting', 'accepted_from_buyer', 'sent_to_buyer', 'in_work'];
  if (!validStatuses.includes(work_status))
    return res.status(400).json({ error: 'Неверный статус' });
  const coe = db.queryOne('SELECT * FROM custom_order_executors WHERE custom_order_id=? AND executor_id=?',
    [req.params.id, req.user.id]);
  if (!coe) return res.status(404).json({ error: 'Не найден' });
  db.runQuery('UPDATE custom_order_executors SET work_status=? WHERE id=?', [work_status, coe.id]);
  res.json({ success: true });
});

module.exports = router;