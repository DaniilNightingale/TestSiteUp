const router = require('express').Router();
const { getDb } = require('../database');
const { requireAuth } = require('../middleware/auth');

// GET /api/dealer/products — товары на реализации у диллера
router.get('/products', requireAuth, (req, res) => {
  const db = getDb();
  const items = db.queryAll(`
    SELECT dp.*, p.name as product_name, p.cover_photo,
           pv.height, pv.is_painted, pv.is_printed,
           u.username as executor_name
    FROM dealer_products dp
    JOIN products p ON p.id=dp.product_id
    LEFT JOIN product_variants pv ON pv.id=dp.variant_id
    LEFT JOIN users u ON u.id=dp.executor_id
    WHERE dp.dealer_id=? AND dp.status='active' ORDER BY dp.created_at DESC
  `, [req.user.id]);
  res.json({ products: items });
});

// POST /api/dealer/request — запросить товары на реализацию (из корзины)
router.post('/request', requireAuth, (req, res) => {
  const db = getDb();
  const { items, notes, promo_code, with_guarantee } = req.body;
  if (!items || !items.length) return res.status(400).json({ error: 'Нет товаров' });

  // Создаём заказ типа dealer
  const r = db.runQuery(
    "INSERT INTO orders (buyer_id,status,order_type,notes) VALUES (?,?,?,?)",
    [req.user.id, 'dealer_pending', 'dealer', notes || null]
  );
  const orderId = r.lastInsertRowid;

  // Помечаем промокод как использованный
  if (promo_code) {
    try { db.runQuery("UPDATE promo_codes SET is_used=1 WHERE code=?", [promo_code]); } catch {}
  }

  const created = [];
  for (const item of items) {
    const variant = db.queryOne('SELECT * FROM product_variants WHERE id=?', [item.variant_id]);
    if (!variant) continue;

    // Добавляем в order_items
    db.runQuery(
      'INSERT INTO order_items (order_id,product_id,variant_id,executor_id,quantity,price,item_type) VALUES (?,?,?,?,?,?,?)',
      [orderId, item.product_id, item.variant_id, variant.executor_id, item.quantity || 1, variant.price, 'dealer']
    );

    // Создаём dealer_request для исполнителя
    const dr = db.runQuery(
      'INSERT INTO dealer_requests (dealer_id,executor_id,product_id,variant_id,order_id,quantity,status) VALUES (?,?,?,?,?,?,?)',
      [req.user.id, variant.executor_id, item.product_id, item.variant_id, orderId, item.quantity || 1, 'dealer_pending']
    );
    created.push(dr.lastInsertRowid);
  }

  // Очищаем корзину
  db.runQuery('DELETE FROM cart_items WHERE user_id=?', [req.user.id]);

  res.json({ success: true, order_id: orderId, requests_created: created.length });
});

// PUT /api/dealer/products/:id — обновить цену продажи и количество
router.put('/products/:id', requireAuth, (req, res) => {
  const db = getDb();
  const { sale_price, stock, status } = req.body;
  db.runQuery(
    'UPDATE dealer_products SET sale_price=COALESCE(?,sale_price), stock=COALESCE(?,stock), status=COALESCE(?,status) WHERE id=? AND dealer_id=?',
    [sale_price ?? null, stock !== undefined ? stock : null, status || null, req.params.id, req.user.id]
  );
  res.json({ success: true });
});

// DELETE /api/dealer/products/:id
router.delete('/products/:id', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM dealer_products WHERE id=? AND dealer_id=?', [req.params.id, req.user.id]);
  res.json({ success: true });
});

// GET /api/dealer/requests — запросы диллера (dealer_requests)
router.get('/requests', requireAuth, (req, res) => {
  const db = getDb();
  const items = db.queryAll(`
    SELECT dr.*, p.name as product_name, p.cover_photo,
           u.username as executor_name, pv.price as base_price, pv.height
    FROM dealer_requests dr
    JOIN products p ON p.id=dr.product_id
    LEFT JOIN product_variants pv ON pv.id=dr.variant_id
    LEFT JOIN users u ON u.id=dr.executor_id
    WHERE dr.dealer_id=? ORDER BY dr.created_at DESC
  `, [req.user.id]);
  res.json({ requests: items });
});

// POST /api/dealer/seed — тестовые данные для диллера
router.post('/seed', requireAuth, (req, res) => {
  const db = getDb();
  if (req.user.role !== 'dealer' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Только для диллеров' });
  }

  // Получаем товары с вариантами
  const variants = db.queryAll(`
    SELECT pv.*, p.name as product_name, p.id as prod_id
    FROM product_variants pv JOIN products p ON p.id=pv.product_id
    WHERE pv.executor_id IS NOT NULL LIMIT 4
  `);

  if (variants.length === 0) {
    return res.json({ success: false, message: 'Нет товаров с вариантами для seed' });
  }

  let inserted = 0;

  // Создаём dealer_requests
  variants.slice(0, 3).forEach(v => {
    try {
      const r = db.runQuery(
        'INSERT INTO orders (buyer_id,status,order_type) VALUES (?,?,?)',
        [req.user.id, 'dealer_pending', 'dealer']
      );
      db.runQuery(
        'INSERT INTO dealer_requests (dealer_id,executor_id,product_id,variant_id,order_id,quantity,status) VALUES (?,?,?,?,?,?,?)',
        [req.user.id, v.executor_id, v.prod_id, v.id, r.lastInsertRowid, Math.floor(Math.random()*3)+1, 'dealer_pending']
      );
      inserted++;
    } catch (e) { console.log('seed err:', e.message); }
  });

  // Добавляем товары в dealer_products (approved)
  variants.slice(0, 2).forEach(v => {
    try {
      const ex = db.queryOne('SELECT id FROM dealer_products WHERE dealer_id=? AND product_id=? AND variant_id=?',
        [req.user.id, v.prod_id, v.id]);
      if (!ex) {
        db.runQuery(
          'INSERT INTO dealer_products (dealer_id,product_id,variant_id,executor_id,base_price,sale_price,stock,status) VALUES (?,?,?,?,?,?,?,?)',
          [req.user.id, v.prod_id, v.id, v.executor_id, v.price || 1000, Math.round((v.price || 1000) * 1.2), 5, 'active']
        );
      }
    } catch (e) { console.log('dp seed err:', e.message); }
  });

  res.json({ success: true, requests_inserted: inserted });
});

module.exports = router;
