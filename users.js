const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { getDb, saveDb } = require('../database');
const { requireAuth, requireRole } = require('../middleware/auth');

// GET /api/users — список всех (admin)
router.get('/', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { search, role, city, sort = 'id', dir = 'desc', page = 1, limit = 20 } = req.query;
  let where = 'WHERE 1=1';
  const params = [];
  if (search) { where += ' AND (username LIKE ? OR email LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (role) { where += ' AND role=?'; params.push(role); }
  if (city) { where += ' AND city LIKE ?'; params.push(`%${city}%`); }
  const allowedSort = { id: 'id', username: 'username', city: 'city' };
  const sortCol = allowedSort[sort] || 'id';
  const sortDir = dir === 'asc' ? 'ASC' : 'DESC';
  const offset = (page - 1) * limit;
  const total = db.queryOne(`SELECT COUNT(*) as cnt FROM users ${where}`, params);
  const users = db.queryAll(`SELECT id,username,email,role,city,avatar_url,is_active,is_blocked,created_at,spent_total,email_verified,notes,last_order_at FROM users ${where} ORDER BY ${sortCol} ${sortDir} LIMIT ? OFFSET ?`, [...params, +limit, offset]);
  res.json({ users, total: total?.cnt || 0 });
});

// GET /api/users/executors — список исполнителей
router.get('/executors', (req, res) => {
  const db = getDb();
  const { search, page = 1, limit = 20 } = req.query;
  let where = "WHERE u.role IN ('executor','admin')";
  const params = [];
  if (search) { where += ' AND u.username LIKE ?'; params.push(`%${search}%`); }
  const offset = (page - 1) * limit;
  const executors = db.queryAll(`
    SELECT u.id,u.username,u.avatar_url,u.city,
           ep.description,ep.services_json,ep.price_from,ep.price_to,ep.time_from,ep.time_to,
           ep.rating,ep.reviews_count,ep.orders_count,ep.is_verified,
           ep.has_print,ep.has_paint,ep.has_modeling,ep.has_equipment,ep.only_complex,
           u.created_at
    FROM users u
    LEFT JOIN executor_profiles ep ON ep.user_id=u.id
    ${where} ORDER BY ep.rating DESC LIMIT ? OFFSET ?
  `, [...params, +limit, offset]);
  res.json({ executors });
});

// GET /api/users/:id/detail — детальный профиль с паролем (admin only)
router.get('/:id/detail', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const user = db.queryOne(
    'SELECT id,username,email,role,city,avatar_url,created_at,registration_username,notes,spent_total,last_order_at,is_blocked,email_verified,password_hash FROM users WHERE id=?',
    [req.params.id]
  );
  if (!user) return res.status(404).json({ error: 'Не найден' });
  const total_orders = db.queryOne('SELECT COUNT(*) as cnt FROM orders WHERE buyer_id=?', [user.id]);
  const orders_count = total_orders?.cnt || 0;
  res.json({ ...user, orders_count });
});

// GET /api/users/:id — профиль пользователя
router.get('/:id', requireAuth, (req, res) => {
  const db = getDb();
  const user = db.queryOne(
    'SELECT id,username,email,role,city,avatar_url,created_at,registration_username,notes,spent_total,last_order_at,is_blocked,email_verified FROM users WHERE id=?',
    [req.params.id]
  );
  if (!user) return res.status(404).json({ error: 'Не найден' });
  const ep = db.queryOne('SELECT * FROM executor_profiles WHERE user_id=?', [user.id]);
  const total_orders = db.queryOne('SELECT COUNT(*) as cnt FROM orders WHERE buyer_id=?', [user.id]);
  res.json({ user: { ...user, total_orders: total_orders?.cnt || 0 }, executor_profile: ep });
});

// PUT /api/users/me — обновить свой профиль
router.put('/me', requireAuth, (req, res) => {
  const db = getDb();
  const { username, city, notes, avatar_url } = req.body;
  if (username) {
    const ex = db.queryOne('SELECT id FROM users WHERE username=? AND id!=?', [username, req.user.id]);
    if (ex) return res.status(400).json({ error: 'Никнейм занят' });
  }
  db.runQuery(
    'UPDATE users SET username=COALESCE(?,username), city=COALESCE(?,city), notes=COALESCE(?,notes), avatar_url=COALESCE(?,avatar_url), updated_at=datetime("now") WHERE id=?',
    [username || null, city || null, notes !== undefined ? notes : null, avatar_url || null, req.user.id]
  );
  res.json({ success: true });
});

// PUT /api/users/me/password — сменить пароль
router.put('/me/password', requireAuth, (req, res) => {
  const db = getDb();
  const { old_password, new_password } = req.body;
  const user = db.queryOne('SELECT * FROM users WHERE id=?', [req.user.id]);
  if (!user) return res.status(404).json({ error: 'Не найден' });
  const bcrypt = require('bcryptjs');
  if (!bcrypt.compareSync(old_password, user.password_hash))
    return res.status(400).json({ error: 'Неверный текущий пароль' });
  const hash = bcrypt.hashSync(new_password, 10);
  db.runQuery('UPDATE users SET password_hash=? WHERE id=?', [hash, req.user.id]);
  res.json({ success: true });
});

// PUT /api/users/:id/password — сменить пароль любого (admin)
router.put('/:id/password', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { new_password } = req.body;
  if (!new_password || new_password.length < 6) return res.status(400).json({ error: 'Минимум 6 символов' });
  const hash = require('bcryptjs').hashSync(new_password, 10);
  db.runQuery('UPDATE users SET password_hash=? WHERE id=?', [hash, req.params.id]);
  res.json({ success: true });
});

// PUT /api/users/:id/role — изменить роль (admin)
router.put('/:id/role', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { role } = req.body;
  if (!['buyer','executor','dealer','admin'].includes(role))
    return res.status(400).json({ error: 'Неверная роль' });
  db.runQuery('UPDATE users SET role=? WHERE id=?', [role, req.params.id]);
  res.json({ success: true });
});

// PUT /api/users/:id/block — заблокировать/разблокировать (admin)
router.put('/:id/block', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { blocked } = req.body;
  db.runQuery('UPDATE users SET is_blocked=? WHERE id=?', [blocked ? 1 : 0, req.params.id]);
  res.json({ success: true });
});

// DELETE /api/users/:id — удалить (admin)
router.delete('/:id', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM users WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

// POST /api/users — создать пользователя (admin)
router.post('/', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { username, email, password, role, city } = req.body;
  if (!username || !email || !password) return res.status(400).json({ error: 'Заполните поля' });
  const hash = require('bcryptjs').hashSync(password, 10);
  try {
    const r = db.runQuery(
      'INSERT INTO users (username,email,password_hash,role,city,registration_username,email_verified) VALUES (?,?,?,?,?,?,1)',
      [username, email, hash, role || 'buyer', city || null, username]
    );
    res.json({ success: true, id: r.lastInsertRowid });
  } catch(e) {
    res.status(400).json({ error: 'Никнейм или email уже заняты' });
  }
});

// GET /api/users/me/blacklist — чёрный список
router.get('/me/blacklist', requireAuth, (req, res) => {
  const db = getDb();
  const list = db.queryAll(
    'SELECT b.id,b.blocked_user_id,b.reason,b.created_at,u.username,u.avatar_url FROM blacklist b JOIN users u ON u.id=b.blocked_user_id WHERE b.user_id=?',
    [req.user.id]
  );
  res.json({ blacklist: list });
});

// POST /api/users/me/blacklist — добавить в ЧС
router.post('/me/blacklist', requireAuth, (req, res) => {
  const db = getDb();
  const { blocked_user_id, reason } = req.body;
  try {
    db.runQuery('INSERT OR IGNORE INTO blacklist (user_id,blocked_user_id,reason) VALUES (?,?,?)',
      [req.user.id, blocked_user_id, reason || null]);
    res.json({ success: true });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

// DELETE /api/users/me/blacklist/:id — убрать из ЧС
router.delete('/me/blacklist/:id', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM blacklist WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
  res.json({ success: true });
});

// GET /api/users/me/permissions — права
router.get('/me/permissions', requireAuth, (req, res) => {
  const db = getDb();
  const perms = db.queryAll('SELECT permission FROM user_permissions WHERE user_id=?', [req.user.id]);
  res.json({ permissions: perms.map(p => p.permission) });
});

// GET /api/users/:id/permissions — права пользователя (admin)
router.get('/:id/permissions', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const denied = db.queryAll('SELECT permission FROM user_permissions WHERE user_id=? AND permission LIKE \'denied:%\'', [req.params.id]);
  res.json({ permissions: denied.map(p => p.permission.replace('denied:', '')) });
});

// PUT /api/users/:id/permissions — обновить запреты (admin)
// PUT /api/users/:id — общее редактирование (admin)
router.put('/:id', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { username, role, city, is_blocked, blocked_pages } = req.body;
  const id = req.params.id;
  if (!id) return res.status(400).json({ error: 'Не указан id' });

  if (username) {
    const ex = db.queryOne('SELECT id FROM users WHERE username=? AND id!=?', [username, id]);
    if (ex) return res.status(400).json({ error: 'Никнейм уже занят' });
  }
  if (role && !['admin','buyer','executor','dealer'].includes(role))
    return res.status(400).json({ error: 'Неверная роль' });

  const fields = [];
  const vals = [];
  if (username !== undefined)     { fields.push('username=?');      vals.push(username); }
  if (role !== undefined)         { fields.push('role=?');          vals.push(role); }
  if (city !== undefined)         { fields.push('city=?');          vals.push(city); }
  if (is_blocked !== undefined)   { fields.push('is_blocked=?');    vals.push(is_blocked ? 1 : 0); }
  if (blocked_pages !== undefined){ fields.push('blocked_pages=?'); vals.push(blocked_pages); }

  if (!fields.length) return res.json({ success: true });
  vals.push(id);
  db.runQuery(`UPDATE users SET ${fields.join(',')} WHERE id=?`, vals);
  res.json({ success: true });
});

router.put('/:id/permissions', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { denied = [] } = req.body;
  db.runQuery('DELETE FROM user_permissions WHERE user_id=? AND permission LIKE \'denied:%\'', [req.params.id]);
  for (const p of denied) {
    db.runQuery('INSERT INTO user_permissions (user_id, permission) VALUES (?,?)', [req.params.id, `denied:${p}`]);
  }
  res.json({ success: true });
});

module.exports = router;