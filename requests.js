const router = require('express').Router();
const { getDb } = require('../database');
const { requireAuth, requireRole } = require('../middleware/auth');

// GET /api/requests
router.get('/', requireAuth, (req, res) => {
  const db = getDb();
  const { status, type, page = 1, limit = 20 } = req.query;
  let where = 'WHERE 1=1';
  const params = [];
  if (req.user.role !== 'admin') { where += ' AND r.requester_id=?'; params.push(req.user.id); }
  if (status) { where += ' AND r.status=?'; params.push(status); }
  if (type) { where += ' AND r.request_type=?'; params.push(type); }
  const offset = (page - 1) * limit;
  const rows = db.queryAll(`
    SELECT r.*, u.username as requester_name FROM requests r
    JOIN users u ON u.id=r.requester_id
    ${where} ORDER BY r.created_at DESC LIMIT ? OFFSET ?
  `, [...params, +limit, offset]);
  res.json({ requests: rows });
});

// POST /api/requests
router.post('/', requireAuth, (req, res) => {
  const db = getDb();
  const { title, description, request_type, city, related_id, model_data } = req.body;
  if (!title || !request_type) return res.status(400).json({ error: 'Поля обязательны' });
  // Если тип 'модель' — сохраняем данные модели в JSON
  let model_data_json = null;
  if (request_type === 'модель' && model_data) {
    try { model_data_json = JSON.stringify(model_data); } catch {}
  }
  const r = db.runQuery(
    'INSERT INTO requests (requester_id,title,description,request_type,city,related_id,model_data_json) VALUES (?,?,?,?,?,?,?)',
    [req.user.id, title, description||null, request_type, city||null, related_id||null, model_data_json]
  );
  // Уведомить admin
  const admin = db.queryOne("SELECT id FROM users WHERE role='admin' LIMIT 1");
  if (admin) db.runQuery('INSERT INTO notifications (user_id,type,title,body) VALUES (?,?,?,?)',
    [admin.id,'new_request','Новый запрос',`${title} от ${req.user.username || 'пользователя'}`]);
  res.json({ success: true, id: r.lastInsertRowid });
});

// PUT /api/requests/:id/status
router.put('/:id/status', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { status, admin_comment } = req.body;
  db.runQuery('UPDATE requests SET status=?,admin_comment=COALESCE(?,admin_comment),updated_at=datetime("now") WHERE id=?',
    [status, admin_comment||null, req.params.id]);
  res.json({ success: true });
});

// PUT /api/requests/:id
router.put('/:id', requireAuth, (req, res) => {
  const db = getDb();
  const { title, description } = req.body;
  db.runQuery('UPDATE requests SET title=COALESCE(?,title), description=COALESCE(?,description), updated_at=datetime("now") WHERE id=? AND requester_id=?',
    [title||null, description||null, req.params.id, req.user.id]);
  res.json({ success: true });
});

// DELETE /api/requests/:id
router.delete('/:id', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM requests WHERE id=? AND (requester_id=? OR ?=1)',
    [req.params.id, req.user.id, req.user.role==='admin'?1:0]);
  res.json({ success: true });
});

// POST /api/requests/seed — тестовые запросы
router.post('/seed', requireAuth, (req, res) => {
  const db = getDb();
  const testRequests = [
    { title: 'Добавить модель из Nier Automata', type: 'модель', status: 'ожидает' },
    { title: 'Изменить права на исполнителя', type: 'права', status: 'принято' },
    { title: 'Спор по заказу #42', type: 'спор', status: 'исполнено' },
    { title: 'Редактировать товар #15', type: 'товар', status: 'отклонено' },
  ];
  let inserted = 0;
  testRequests.forEach(r => {
    try {
      db.runQuery('INSERT INTO requests (user_id,title,request_type,status) VALUES (?,?,?,?)',
        [req.user.id, r.title, r.type, r.status]);
      inserted++;
    } catch {}
  });
  res.json({ success: true, inserted });
});

module.exports = router;

// ─── GET /api/requests/my ─────────────────────────────────────────────────
router.get('/my', requireAuth, (req, res) => {
  const db = getDb();
  const { search, type } = req.query;
  let where = 'WHERE r.user_id=?';
  const params = [req.user.id];
  if (type) { where += ' AND r.type=?'; params.push(type); }
  if (search) { where += ' AND r.title LIKE ?'; params.push(`%${search}%`); }
  const items = db.queryAll(`SELECT r.* FROM requests r ${where} ORDER BY r.created_at DESC`, params);
  res.json({ requests: items });
});

// ─── PUT /api/requests/:id/status ─────────────────────────────────────────
router.put('/:id/status', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { status } = req.body;
  db.runQuery('UPDATE requests SET status=? WHERE id=?', [status, req.params.id]);
  res.json({ success: true });
});

// ─── DELETE /api/requests/:id ─────────────────────────────────────────────
router.delete('/:id', requireAuth, (req, res) => {
  const db = getDb();
  const r = db.queryOne('SELECT * FROM requests WHERE id=?', [req.params.id]);
  if (!r) return res.status(404).json({ error: 'Не найден' });
  if (req.user.role !== 'admin' && r.user_id !== req.user.id) return res.status(403).json({ error: 'Нет доступа' });
  db.runQuery('DELETE FROM requests WHERE id=?', [req.params.id]);
  res.json({ success: true });
});