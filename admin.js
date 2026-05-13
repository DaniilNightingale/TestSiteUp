const router = require('express').Router();
const { getDb } = require('../database');
const { requireAuth, requireRole } = require('../middleware/auth');

// ─── GET /api/admin/stats ─────────────────────────────────────────────────
router.get('/stats', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const total_products = db.queryOne('SELECT COUNT(*) as cnt FROM products WHERE is_active=1');
  const total_orders = db.queryOne('SELECT COUNT(*) as cnt FROM orders');
  const total_users = db.queryOne('SELECT COUNT(*) as cnt FROM users');
  const new_orders_today = db.queryOne("SELECT COUNT(*) as cnt FROM orders WHERE date(created_at)=date('now')");
  const new_orders_week = db.queryOne("SELECT COUNT(*) as cnt FROM orders WHERE created_at >= datetime('now','-7 days')");
  const new_orders_month = db.queryOne("SELECT COUNT(*) as cnt FROM orders WHERE created_at >= datetime('now','-30 days')");
  const new_orders_hour = db.queryOne("SELECT COUNT(*) as cnt FROM orders WHERE created_at >= datetime('now','-1 hour')");
  const pending_requests = db.queryOne("SELECT COUNT(*) as cnt FROM requests WHERE status='pending'");
  const pending_measurements = db.queryOne("SELECT COUNT(*) as cnt FROM measurements WHERE status='pending'");
  const unread_messages = db.queryOne("SELECT COUNT(*) as cnt FROM messages WHERE is_read=0");
  const new_products_today = db.queryOne("SELECT COUNT(*) as cnt FROM products WHERE date(created_at)=date('now')");
  const new_products_week = db.queryOne("SELECT COUNT(*) as cnt FROM products WHERE created_at >= datetime('now','-7 days')");
  res.json({
    total_products: total_products?.cnt || 0,
    total_orders: total_orders?.cnt || 0,
    total_users: total_users?.cnt || 0,
    new_orders_today: new_orders_today?.cnt || 0,
    new_orders_week: new_orders_week?.cnt || 0,
    new_orders_month: new_orders_month?.cnt || 0,
    new_orders_hour: new_orders_hour?.cnt || 0,
    pending_requests: pending_requests?.cnt || 0,
    pending_measurements: pending_measurements?.cnt || 0,
    unread_messages: unread_messages?.cnt || 0,
    new_products_today: new_products_today?.cnt || 0,
    new_products_week: new_products_week?.cnt || 0,
  });
});

// ─── GET /api/admin/payment-settings ──────────────────────────────────────
router.get('/payment-settings', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const ps = db.queryOne('SELECT * FROM payment_settings LIMIT 1');
  const priceSettings = db.queryAll('SELECT * FROM price_settings');
  res.json({ payment: ps, price_settings: priceSettings });
});

// ─── PUT /api/admin/payment-settings ──────────────────────────────────────
router.put('/payment-settings', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { payment_text, qr_image, guarantee_executor_percent, guarantee_delivery_percent } = req.body;
  db.runQuery(`UPDATE payment_settings SET payment_text=COALESCE(?,payment_text), qr_image=COALESCE(?,qr_image),
    guarantee_executor_percent=COALESCE(?,guarantee_executor_percent),
    guarantee_delivery_percent=COALESCE(?,guarantee_delivery_percent), updated_at=datetime('now')`,
    [payment_text||null, qr_image||null, guarantee_executor_percent||null, guarantee_delivery_percent||null]);
  res.json({ success: true });
});

// ─── PUT /api/admin/price-settings ────────────────────────────────────────
router.put('/price-settings', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const settings = req.body; // { key: value, ... }
  for (const [key, value] of Object.entries(settings)) {
    db.runQuery("UPDATE price_settings SET value=?, updated_at=datetime('now') WHERE key=?", [String(value), key]);
  }
  res.json({ success: true });
});

// ─── PROMOTIONS ───────────────────────────────────────────────────────────
router.get('/promotions', (req, res) => {
  const db = getDb();
  const promos = db.queryAll('SELECT * FROM promotions WHERE is_active=1 ORDER BY created_at DESC');
  res.json({ promotions: promos });
});

router.post('/promotions', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { title, description, banner_url, discount_type, discount_value, starts_at, ends_at, product_id, category_id } = req.body;
  if (!title) return res.status(400).json({ error: 'Название обязательно' });
  const r = db.runQuery(
    'INSERT INTO promotions (title,description,banner_url,discount_type,discount_value,starts_at,ends_at,product_id,category_id,created_by) VALUES (?,?,?,?,?,?,?,?,?,?)',
    [title, description||null, banner_url||null, discount_type||'percent', discount_value||0, starts_at||null, ends_at||null, product_id||null, category_id||null, req.user.id]
  );
  res.json({ success: true, id: r.lastInsertRowid });
});

router.put('/promotions/:id', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { title, discount_value, is_active, banner_url } = req.body;
  db.runQuery('UPDATE promotions SET title=COALESCE(?,title), discount_value=COALESCE(?,discount_value), is_active=COALESCE(?,is_active), banner_url=COALESCE(?,banner_url) WHERE id=?',
    [title||null, discount_value||null, is_active!==undefined?is_active:null, banner_url||null, req.params.id]);
  res.json({ success: true });
});

router.delete('/promotions/:id', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM promotions WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

// ─── PROMO CODES ──────────────────────────────────────────────────────────
router.get('/promo-codes', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  res.json({ promo_codes: db.queryAll('SELECT * FROM promo_codes ORDER BY created_at DESC') });
});

router.post('/promo-codes', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { code, discount_type, discount_value, max_uses, expires_at } = req.body;
  if (!code) return res.status(400).json({ error: 'Код обязателен' });
  try {
    const r = db.runQuery(
      'INSERT INTO promo_codes (code,discount_type,discount_value,max_uses,expires_at,created_by) VALUES (?,?,?,?,?,?)',
      [code, discount_type||'percent', discount_value||0, max_uses||1, expires_at||null, req.user.id]
    );
    res.json({ success: true, id: r.lastInsertRowid });
  } catch(e) { res.status(400).json({ error: 'Код уже существует' }); }
});

router.delete('/promo-codes/:id', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM promo_codes WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

// ─── VERIFIED MODELS ──────────────────────────────────────────────────────
router.get('/verified-models', (req, res) => {
  const db = getDb();
  const models = db.queryAll('SELECT * FROM verified_models ORDER BY created_at DESC');
  const result = models.map(m => {
    const products = db.queryAll('SELECT product_id FROM verified_model_products WHERE model_id=?', [m.id]);
    return { ...m, product_ids: products.map(p => p.product_id) };
  });
  res.json({ models: result });
});

router.post('/verified-models', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { name, description, commission_percent, download_link, photo_url } = req.body;
  if (!name) return res.status(400).json({ error: 'Название обязательно' });
  const r = db.runQuery(
    'INSERT INTO verified_models (name,description,added_by,verified_by,commission_percent,download_link,photo_url) VALUES (?,?,?,?,?,?,?)',
    [name, description||null, req.user.id, req.user.id, parseFloat(commission_percent)||0, download_link||null, photo_url||null]
  );
  res.json({ success: true, id: r.lastInsertRowid });
});

// PUT /api/admin/verified-models/:id — редактирование модели
router.put('/verified-models/:id', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { name, description, commission_percent, download_link, photo_url } = req.body;
  const m = db.queryOne('SELECT id FROM verified_models WHERE id=?', [req.params.id]);
  if (!m) return res.status(404).json({ error: 'Модель не найдена' });
  db.runQuery(
    `UPDATE verified_models SET
      name=COALESCE(?,name),
      description=COALESCE(?,description),
      commission_percent=COALESCE(?,commission_percent),
      download_link=COALESCE(?,download_link),
      photo_url=COALESCE(?,photo_url)
    WHERE id=?`,
    [name||null, description||null,
     commission_percent !== undefined ? parseFloat(commission_percent) : null,
     download_link||null, photo_url||null,
     req.params.id]
  );
  res.json({ success: true });
});

router.delete('/verified-models/:id', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM verified_models WHERE id=?', [req.params.id]);
  db.runQuery('DELETE FROM verified_model_products WHERE model_id=?', [req.params.id]);
  res.json({ success: true });
});

router.post('/verified-models/:id/products', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { product_id } = req.body;
  try {
    db.runQuery('INSERT OR IGNORE INTO verified_model_products (model_id,product_id) VALUES (?,?)', [req.params.id, product_id]);
    res.json({ success: true });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

router.delete('/verified-models/:id/products/:pid', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM verified_model_products WHERE model_id=? AND product_id=?', [req.params.id, req.params.pid]);
  res.json({ success: true });
});

// ─── MODEL REQUESTS (от исполнителей) ────────────────────────────────────
router.get('/model-requests', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const rows = db.queryAll('SELECT mr.*, u.username FROM verified_model_requests mr JOIN users u ON u.id=mr.user_id WHERE mr.status="pending"');
  res.json({ requests: rows });
});

router.put('/model-requests/:id/approve', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const mr = db.queryOne('SELECT * FROM verified_model_requests WHERE id=?', [req.params.id]);
  if (!mr) return res.status(404).json({ error: 'Не найден' });
  if (mr.action === 'add') {
    db.runQuery('INSERT INTO verified_models (name,description,added_by,verified_by) VALUES (?,?,?,?)',
      [mr.model_name, mr.model_description||null, mr.user_id, req.user.id]);
  }
  db.runQuery("UPDATE verified_model_requests SET status='approved' WHERE id=?", [req.params.id]);
  res.json({ success: true });
});

router.put('/model-requests/:id/reject', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  db.runQuery("UPDATE verified_model_requests SET status='rejected' WHERE id=?", [req.params.id]);
  res.json({ success: true });
});

// ─── PROMO BANNER ──────────────────────────────────────────────────────
router.get('/promo-banner', (req, res) => {
  const db = getDb();
  const banner = db.queryOne('SELECT * FROM promo_banners LIMIT 1');
  res.json(banner || { image_url: '', title: '', active: true });
});

router.put('/promo-banner', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { image_url, title, active } = req.body;
  const existing = db.queryOne('SELECT id FROM promo_banners LIMIT 1');
  if (existing) {
    db.runQuery('UPDATE promo_banners SET image_url=?, title=?, active=? WHERE id=?',
      [image_url||null, title||null, active ? 1 : 0, existing.id]);
  } else {
    db.runQuery('INSERT INTO promo_banners (image_url, title, active) VALUES (?,?,?)',
      [image_url||null, title||null, active ? 1 : 0]);
  }
  res.json({ success: true });
});


module.exports = router;