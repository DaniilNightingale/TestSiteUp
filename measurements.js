const router = require('express').Router();
const { getDb } = require('../database');
const { requireAuth } = require('../middleware/auth');

// GET /api/measurements
router.get('/', requireAuth, (req, res) => {
  const db = getDb();
  const { status } = req.query;
  let where = 'WHERE 1=1';
  const params = [];

  if (req.user.role === 'buyer' || req.user.role === 'dealer') {
    where += ' AND m.requester_id=?'; params.push(req.user.id);
  } else if (req.user.role === 'executor') {
    if (status === 'available') {
      where += ' AND m.status=?'; params.push('pending');
    } else {
      where += ' AND (m.requester_id=? OR m.accepted_by=? OR m.completed_by=?)';
      params.push(req.user.id, req.user.id, req.user.id);
    }
  }
  if (status && req.user.role === 'admin') { where += ' AND m.status=?'; params.push(status); }

  const measurements = db.queryAll(`
    SELECT m.*, u.username as requester_name, u.city as requester_city,
           ua.username as accepted_name, uc.username as completed_name
    FROM measurements m
    JOIN users u ON u.id=m.requester_id
    LEFT JOIN users ua ON ua.id=m.accepted_by
    LEFT JOIN users uc ON uc.id=m.completed_by
    ${where} ORDER BY m.created_at DESC LIMIT 100
  `, params);
  res.json({ measurements });
});

// POST /api/measurements — создать замер (город берётся из профиля)
router.post('/', requireAuth, (req, res) => {
  const db = getDb();
  const { title, height, notes, catalog_product_id, model_link, photo } = req.body;

  // Берём город из профиля пользователя
  const userProfile = db.queryOne('SELECT city FROM users WHERE id=?', [req.user.id]);
  const city = userProfile?.city || null;

  const ps = db.queryOne("SELECT value FROM price_settings WHERE key='measurement_accept_hours'");
  const hours = parseInt(ps?.value || 24);
  const autoReject = new Date(Date.now() + hours * 3600000).toISOString();

  const { width, depth } = req.body;
  const r = db.runQuery(
    `INSERT INTO measurements (requester_id,title,city,height,width,depth,notes,catalog_product_id,model_link,photo,auto_reject_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [req.user.id, title || 'Замер', city, height || null, width || null, depth || null,
     notes || null, catalog_product_id || null, model_link || null, photo || null, autoReject]
  );
  res.json({ success: true, id: r.lastInsertRowid, city });
});

// PUT /api/measurements/:id
router.put('/:id', requireAuth, (req, res) => {
  const db = getDb();
  const m = db.queryOne('SELECT * FROM measurements WHERE id=?', [req.params.id]);
  if (!m) return res.status(404).json({ error: 'Не найден' });
  const { title, height, address, notes, status } = req.body;
  db.runQuery('UPDATE measurements SET title=COALESCE(?,title), height=COALESCE(?,height), address=COALESCE(?,address), notes=COALESCE(?,notes), status=COALESCE(?,status) WHERE id=?',
    [title || null, height || null, address || null, notes || null, status || null, req.params.id]);
  res.json({ success: true });
});

// POST /api/measurements/:id/accept — принять замер
router.post('/:id/accept', requireAuth, (req, res) => {
  const db = getDb();
  const m = db.queryOne('SELECT * FROM measurements WHERE id=?', [req.params.id]);
  if (!m) return res.status(404).json({ error: 'Не найден' });
  if (m.status !== 'pending') return res.status(400).json({ error: 'Замер уже обработан' });

  if (req.user.role === 'executor') {
    const u = db.queryOne('SELECT last_measurement_accept_at FROM users WHERE id=?', [req.user.id]);
    if (u?.last_measurement_accept_at) {
      const diff = Date.now() - new Date(u.last_measurement_accept_at).getTime();
      if (diff < 600000) {
        const rem = Math.ceil((600000 - diff) / 1000);
        return res.status(429).json({ error: `Подождите ещё ${Math.floor(rem/60)}:${String(rem%60).padStart(2,'0')}`, cooldown_seconds: rem });
      }
    }
  }

  db.runQuery("UPDATE measurements SET status='accepted', accepted_by=?, accepted_at=datetime('now') WHERE id=?", [req.user.id, req.params.id]);
  db.runQuery("UPDATE users SET last_measurement_accept_at=datetime('now') WHERE id=?", [req.user.id]);
  res.json({ success: true });
});

// POST /api/measurements/:id/complete
router.post('/:id/complete', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery("UPDATE measurements SET status='completed', completed_by=?, completed_at=datetime('now') WHERE id=?",
    [req.user.id, req.params.id]);
  res.json({ success: true });
});

// DELETE /api/measurements/:id
router.delete('/:id', requireAuth, (req, res) => {
  const db = getDb();
  const m = db.queryOne('SELECT * FROM measurements WHERE id=?', [req.params.id]);
  if (!m) return res.status(404).json({ error: 'Не найден' });
  if (req.user.role !== 'admin' && m.requester_id !== req.user.id)
    return res.status(403).json({ error: 'Нет доступа' });
  db.runQuery('DELETE FROM measurements WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

// PUT /api/measurements/:id/status
router.put('/:id/status', requireAuth, (req, res) => {
  const db = getDb();
  const { status } = req.body;
  const m = db.queryOne('SELECT * FROM measurements WHERE id=?', [req.params.id]);
  if (!m) return res.status(404).json({ error: 'Не найден' });
  if (status === 'rejected' && req.user.role !== 'admin')
    return res.status(403).json({ error: 'Отклонять может только администратор' });
  db.runQuery('UPDATE measurements SET status=? WHERE id=?', [status, req.params.id]);
  res.json({ success: true });
});

// POST /api/measurements/seed — тестовые замеры
router.post('/seed', requireAuth, (req, res) => {
  const db = getDb();
  const userProfile = db.queryOne('SELECT city FROM users WHERE id=?', [req.user.id]);
  const city = userProfile?.city || 'Москва';

  const testData = [
    { title: 'Замер карниза в гостиной', height: 2700, address: 'ул. Тверская, 15, кв. 42', status: 'pending' },
    { title: 'Замер штор в спальне', height: 2500, address: 'пр. Ленина, 8, кв. 101', status: 'accepted' },
    { title: 'Замер жалюзи на кухне', height: 2200, address: 'ул. Садовая, 33, кв. 5', status: 'completed' },
  ];

  let inserted = 0;
  const autoReject = new Date(Date.now() + 24 * 3600000).toISOString();
  testData.forEach(m => {
    try {
      db.runQuery(
        'INSERT INTO measurements (requester_id,title,city,height,address,status,auto_reject_at) VALUES (?,?,?,?,?,?,?)',
        [req.user.id, m.title, city, m.height, m.address, m.status, autoReject]
      );
      inserted++;
    } catch {}
  });
  res.json({ success: true, inserted, city });
});

module.exports = router;