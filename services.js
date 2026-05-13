const router = require('express').Router();
const { getDb } = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');

router.get('/portfolio/list', (req, res) => {
  const { executor_id } = req.query;
  if (!executor_id) return res.status(400).json({ error: 'executor_id обязателен' });
  res.json({ items: getDb().queryAll('SELECT * FROM portfolio_items WHERE executor_id=? ORDER BY created_at DESC',[executor_id]) });
});
router.post('/portfolio', authMiddleware, requireRole('executor'), (req, res) => {
  const db = getDb();
  const { title, description, images_json } = req.body;
  if (!title) return res.status(400).json({ error: 'Название обязательно' });
  const { lastInsertRowid } = db.runQuery('INSERT INTO portfolio_items (executor_id,title,description,images_json) VALUES (?,?,?,?)',[req.user.id,title,description||'',images_json||'[]']);
  res.status(201).json(db.queryOne('SELECT * FROM portfolio_items WHERE id=?',[lastInsertRowid]));
});
router.get('/reviews/list', (req, res) => {
  const { target_id } = req.query;
  if (!target_id) return res.status(400).json({ error: 'target_id обязателен' });
  res.json({ reviews: getDb().queryAll(`SELECT r.*,u.full_name as reviewer_name,u.avatar_url as reviewer_avatar
    FROM reviews r JOIN users u ON u.id=r.reviewer_id WHERE r.target_id=? ORDER BY r.created_at DESC`,[target_id]) });
});
router.post('/reviews', authMiddleware, requireRole('buyer'), (req, res) => {
  const db = getDb();
  const { order_id, target_id, rating, comment } = req.body;
  if (!target_id||!rating) return res.status(400).json({ error: 'Получатель и оценка обязательны' });
  const { lastInsertRowid } = db.runQuery('INSERT INTO reviews (order_id,reviewer_id,target_id,rating,comment) VALUES (?,?,?,?,?)',[order_id||null,req.user.id,target_id,rating,comment||null]);
  const avg = db.queryOne('SELECT AVG(rating) as avg,COUNT(*) as cnt FROM reviews WHERE target_id=?',[target_id]);
  db.runQuery('UPDATE executor_profiles SET rating=?,reviews_count=? WHERE user_id=?',[Math.round(avg.avg*10)/10,avg.cnt,target_id]);
  res.status(201).json(db.queryOne('SELECT * FROM reviews WHERE id=?',[lastInsertRowid]));
});

router.get('/', (req, res) => {
  const db = getDb();
  const { executor_id, category_id, search, page=1, limit=20 } = req.query;
  let sql = `SELECT s.*,c.name as category_name,u.full_name as executor_name,u.avatar_url as executor_avatar,ep.rating,ep.is_verified
    FROM services s LEFT JOIN categories c ON c.id=s.category_id JOIN users u ON u.id=s.executor_id
    LEFT JOIN executor_profiles ep ON ep.user_id=s.executor_id WHERE s.is_active=1 AND u.is_active=1`;
  const p = [];
  if (executor_id) { sql+=' AND s.executor_id=?'; p.push(executor_id); }
  if (category_id) { sql+=' AND s.category_id=?'; p.push(category_id); }
  if (search) { sql+=' AND (s.title LIKE ? OR s.description LIKE ?)'; p.push(`%${search}%`,`%${search}%`); }
  sql+=' ORDER BY ep.rating DESC,s.created_at DESC LIMIT ? OFFSET ?';
  p.push(Number(limit),(Number(page)-1)*Number(limit));
  res.json({ services: db.queryAll(sql,p) });
});
router.get('/:id', (req, res) => {
  const s = getDb().queryOne(`SELECT s.*,c.name as category_name,u.full_name as executor_name,ep.rating,ep.reviews_count,ep.is_verified
    FROM services s LEFT JOIN categories c ON c.id=s.category_id JOIN users u ON u.id=s.executor_id
    LEFT JOIN executor_profiles ep ON ep.user_id=s.executor_id WHERE s.id=?`,[req.params.id]);
  if (!s) return res.status(404).json({ error: 'Не найдена' });
  res.json(s);
});
router.post('/', authMiddleware, requireRole('executor'), (req, res) => {
  const db = getDb();
  const { category_id, title, description, price, price_type, images_json } = req.body;
  if (!title) return res.status(400).json({ error: 'Название обязательно' });
  const { lastInsertRowid } = db.runQuery('INSERT INTO services (executor_id,category_id,title,description,price,price_type,images_json) VALUES (?,?,?,?,?,?,?)',
    [req.user.id,category_id||null,title,description||'',price||0,price_type||'fixed',images_json||'[]']);
  res.status(201).json(db.queryOne('SELECT * FROM services WHERE id=?',[lastInsertRowid]));
});
router.put('/:id', authMiddleware, requireRole('executor','admin'), (req, res) => {
  const db = getDb();
  const svc = db.queryOne('SELECT * FROM services WHERE id=?',[req.params.id]);
  if (!svc) return res.status(404).json({ error: 'Не найдена' });
  if (req.user.role==='executor'&&svc.executor_id!==req.user.id) return res.status(403).json({ error: 'Доступ запрещён' });
  const { title,description,price,price_type,images_json,category_id,is_active } = req.body;
  db.runQuery('UPDATE services SET title=COALESCE(?,title),description=COALESCE(?,description),price=COALESCE(?,price),price_type=COALESCE(?,price_type),images_json=COALESCE(?,images_json),category_id=COALESCE(?,category_id),is_active=COALESCE(?,is_active) WHERE id=?',
    [title||null,description||null,price??null,price_type||null,images_json||null,category_id??null,is_active??null,req.params.id]);
  res.json(db.queryOne('SELECT * FROM services WHERE id=?',[req.params.id]));
});
router.delete('/:id', authMiddleware, requireRole('executor','admin'), (req, res) => {
  getDb().runQuery('UPDATE services SET is_active=0 WHERE id=?',[req.params.id]);
  res.json({ success: true });
});

module.exports = router;
