const router = require('express').Router();
const { getDb } = require('../database');
const { requireAuth } = require('../middleware/auth');

// GET /api/cart
router.get('/', requireAuth, (req, res) => {
  const db = getDb();
  const items = db.queryAll(`
    SELECT ci.*, p.name as product_name, p.cover_photo,
           pv.price, pv.height, pv.is_painted, pv.is_printed, pv.is_verified_model, pv.is_3d_modeling,
           u.username as executor_name
    FROM cart_items ci
    LEFT JOIN products p ON p.id=ci.product_id
    LEFT JOIN product_variants pv ON pv.id=ci.variant_id
    LEFT JOIN users u ON u.id=pv.executor_id
    WHERE ci.user_id=?
  `, [req.user.id]);

  const coeff = parseFloat(db.queryOne("SELECT value FROM price_settings WHERE key='price_coefficient'")?.value || 1);
  const ps = db.queryOne('SELECT * FROM payment_settings LIMIT 1');
  const result = items.map(i => ({ ...i, display_price: (i.price || 0) * coeff }));
  const total = result.reduce((s, i) => s + i.display_price * i.quantity, 0);
  res.json({ items: result, total, payment_settings: ps });
});

// POST /api/cart
router.post('/', requireAuth, (req, res) => {
  const db = getDb();
  const { product_id, variant_id, quantity = 1 } = req.body;
  if (!product_id || !variant_id) return res.status(400).json({ error: 'Выберите характеристики' });
  const ex = db.queryOne('SELECT id FROM cart_items WHERE user_id=? AND product_id=? AND variant_id=?',
    [req.user.id, product_id, variant_id]);
  if (ex) {
    db.runQuery('UPDATE cart_items SET quantity=quantity+? WHERE id=?', [quantity, ex.id]);
  } else {
    db.runQuery('INSERT INTO cart_items (user_id,product_id,variant_id,quantity) VALUES (?,?,?,?)',
      [req.user.id, product_id, variant_id, quantity]);
  }
  res.json({ success: true });
});

// DELETE /api/cart/:id
router.delete('/:id', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM cart_items WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
  res.json({ success: true });
});

// DELETE /api/cart — очистить корзину
router.delete('/', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM cart_items WHERE user_id=?', [req.user.id]);
  res.json({ success: true });
});

// POST /api/cart/validate-promo
router.post('/validate-promo', requireAuth, (req, res) => {
  const db = getDb();
  const { code } = req.body;
  const promo = db.queryOne('SELECT * FROM promo_codes WHERE code=? AND is_active=1', [code]);
  if (!promo) return res.status(404).json({ error: 'Промокод не найден или недействителен' });
  res.json({ promo: { id: promo.id, discount_type: promo.discount_type, discount_value: promo.discount_value } });
});

// POST /api/cart/seed — тестовые товары в корзине
router.post('/seed', requireAuth, (req, res) => {
  const db = getDb();
  const products = db.queryAll('SELECT id, name, price FROM products ORDER BY id LIMIT 3');
  let inserted = 0;
  products.forEach(p => {
    try {
      db.runQuery('INSERT OR IGNORE INTO cart_items (user_id,product_id,quantity,item_type) VALUES (?,?,?,?)',
        [req.user.id, p.id, 1, 'product']);
      inserted++;
    } catch {}
  });
  res.json({ success: true, inserted });
});

module.exports = router;

// ─── POST /api/cart/promo ─────────────────────────────────────────────────
router.post('/promo', requireAuth, (req, res) => {
  const db = getDb();
  const { code } = req.body;
  if (!code) return res.status(400).json({ error: 'Введите промокод' });
  const promo = db.queryOne("SELECT * FROM promo_codes WHERE code=? AND (is_used=0 OR is_used IS NULL) AND (expires_at IS NULL OR date(expires_at)>=date('now'))", [code]);
  if (!promo) return res.status(400).json({ error: 'Промокод не найден или истёк' });
  res.json({ success: true, discount: promo.discount, type: promo.discount_type });
});

// ─── DELETE /api/cart/:id ─────────────────────────────────────────────────
router.delete('/:id', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM cart_items WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
  res.json({ success: true });
});