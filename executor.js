const router = require('express').Router();
const { getDb } = require('../database');
const { requireAuth } = require('../middleware/auth');

// ─── GET /api/executor/profile ────────────────────────────────────────────
router.get('/profile', requireAuth, (req, res) => {
  const db = getDb();
  let ep = db.queryOne('SELECT * FROM executor_profiles WHERE user_id=?', [req.user.id]);
  if (!ep) {
    db.runQuery('INSERT INTO executor_profiles (user_id) VALUES (?)', [req.user.id]);
    ep = db.queryOne('SELECT * FROM executor_profiles WHERE user_id=?', [req.user.id]);
  }
  res.json({ profile: ep });
});

// PUT /api/executor/profile
router.put('/profile', requireAuth, (req, res) => {
  const db = getDb();
  const { description, services_json, price_from, price_to, time_from, time_to } = req.body;
  const ep = db.queryOne('SELECT id FROM executor_profiles WHERE user_id=?', [req.user.id]);
  if (ep) {
    db.runQuery(`UPDATE executor_profiles SET description=COALESCE(?,description), services_json=COALESCE(?,services_json),
      price_from=COALESCE(?,price_from), price_to=COALESCE(?,price_to),
      time_from=COALESCE(?,time_from), time_to=COALESCE(?,time_to) WHERE user_id=?`,
      [description||null, services_json||null, price_from||null, price_to||null, time_from||null, time_to||null, req.user.id]);
  } else {
    db.runQuery('INSERT INTO executor_profiles (user_id,description,services_json,price_from,price_to,time_from,time_to) VALUES (?,?,?,?,?,?,?)',
      [req.user.id, description||null, services_json||null, price_from||null, price_to||null, time_from||null, time_to||null]);
  }
  res.json({ success: true });
});

// ─── PORTFOLIO ────────────────────────────────────────────────────────────
router.get('/portfolio', requireAuth, (req, res) => {
  const db = getDb();
  const items = db.queryAll(`
    SELECT pi.*, o.id as order_id, u.username as buyer_name
    FROM portfolio_items pi
    LEFT JOIN orders o ON o.id=pi.order_id
    LEFT JOIN users u ON u.id=o.buyer_id
    WHERE pi.executor_id=? ORDER BY pi.created_at DESC
  `, [req.user.id]);
  const result = items.map(i => ({ ...i, images: JSON.parse(i.executor_images_json || '[]') }));
  res.json({ portfolio: result });
});

router.get('/portfolio/:uid', (req, res) => {
  const db = getDb();
  const items = db.queryAll('SELECT pi.* FROM portfolio_items pi WHERE pi.executor_id=? ORDER BY pi.created_at DESC', [req.params.uid]);
  const result = items.map(i => ({ ...i, images: JSON.parse(i.executor_images_json || '[]') }));
  res.json({ portfolio: result });
});

router.put('/portfolio/:id', requireAuth, (req, res) => {
  const db = getDb();
  const { executor_images_json } = req.body;
  db.runQuery('UPDATE portfolio_items SET executor_images_json=? WHERE id=? AND executor_id=?',
    [executor_images_json || '[]', req.params.id, req.user.id]);
  res.json({ success: true });
});

// ─── DEALER PRODUCTS (view for executor) ────────────────────────────────
router.get('/dealer-products', requireAuth, (req, res) => {
  const db = getDb();
  const items = db.queryAll(`
    SELECT dp.*, p.name as product_name, p.cover_photo, pv.height, pv.is_painted, pv.is_printed,
           u.username as dealer_name
    FROM dealer_products dp
    JOIN products p ON p.id=dp.product_id
    LEFT JOIN product_variants pv ON pv.id=dp.variant_id
    JOIN users u ON u.id=dp.dealer_id
    WHERE dp.executor_id=? ORDER BY dp.created_at DESC
  `, [req.user.id]);
  res.json({ products: items });
});

router.put('/dealer-products/:id', requireAuth, (req, res) => {
  const db = getDb();
  const { base_price } = req.body;
  db.runQuery('UPDATE dealer_products SET base_price=? WHERE id=? AND executor_id=?',
    [base_price, req.params.id, req.user.id]);
  res.json({ success: true });
});

router.delete('/dealer-products/:id', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM dealer_products WHERE id=? AND executor_id=?', [req.params.id, req.user.id]);
  res.json({ success: true });
});

// ─── DEALER REQUESTS (запросы от диллеров на реализацию товаров исполнителя) ──
// GET /api/executor/dealer-requests — список запросов
router.get('/dealer-requests', requireAuth, (req, res) => {
  const db = getDb();
  const rows = db.queryAll(`
    SELECT dr.*, p.name as product_name, p.cover_photo,
           u.username as dealer_name, pv.price as base_price
    FROM dealer_requests dr
    JOIN products p ON p.id=dr.product_id
    LEFT JOIN product_variants pv ON pv.id=dr.variant_id
    JOIN users u ON u.id=dr.dealer_id
    WHERE dr.executor_id=? ORDER BY dr.created_at DESC
  `, [req.user.id]);
  res.json({ requests: rows });
});

// PUT /api/executor/dealer-requests/:id — одобрить или отклонить
router.put('/dealer-requests/:id', requireAuth, (req, res) => {
  const db = getDb();
  const { status } = req.body; // 'approved' | 'rejected'
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Неверный статус' });
  }

  const dr = db.queryOne('SELECT * FROM dealer_requests WHERE id=? AND executor_id=?', [req.params.id, req.user.id]);
  if (!dr) return res.status(404).json({ error: 'Запрос не найден' });

  db.runQuery('UPDATE dealer_requests SET status=?, updated_at=datetime("now") WHERE id=?', [status, req.params.id]);

  if (status === 'approved') {
    // Добавляем в dealer_products (общий кабинет)
    const existing = db.queryOne('SELECT id FROM dealer_products WHERE dealer_id=? AND product_id=? AND variant_id=?',
      [dr.dealer_id, dr.product_id, dr.variant_id]);
    if (!existing) {
      const variant = db.queryOne('SELECT * FROM product_variants WHERE id=?', [dr.variant_id]);
      db.runQuery(
        'INSERT INTO dealer_products (dealer_id,product_id,variant_id,executor_id,base_price,stock,status) VALUES (?,?,?,?,?,?,?)',
        [dr.dealer_id, dr.product_id, dr.variant_id, req.user.id, variant?.price || 0, dr.quantity || 0, 'active']
      );
    } else {
      db.runQuery('UPDATE dealer_products SET stock=stock+?, status="active" WHERE id=?',
        [dr.quantity || 0, existing.id]);
    }
    // Обновляем orders статус
    if (dr.order_id) {
      db.runQuery("UPDATE orders SET status='approved' WHERE id=?", [dr.order_id]);
    }
    // Уведомление диллеру
    db.runQuery('INSERT INTO notifications (user_id,type,title,body) VALUES (?,?,?,?)',
      [dr.dealer_id, 'dealer_request', 'Запрос одобрен', `Ваш запрос на товар "${dr.product_name || dr.product_id}" одобрен исполнителем.`]);
  } else {
    // Отклонён — уведомление диллеру
    if (dr.order_id) {
      db.runQuery("UPDATE orders SET status='rejected' WHERE id=?", [dr.order_id]);
    }
    db.runQuery('INSERT INTO notifications (user_id,type,title,body) VALUES (?,?,?,?)',
      [dr.dealer_id, 'dealer_request', 'Запрос отклонён', `Ваш запрос на товар был отклонён исполнителем.`]);
  }

  res.json({ success: true, status });
});

// POST /api/executor/dealer-requests/seed — тестовые данные
router.post('/dealer-requests/seed', requireAuth, (req, res) => {
  const db = getDb();
  const dealers = db.queryAll("SELECT id FROM users WHERE role='dealer' LIMIT 3");
  const products = db.queryAll('SELECT p.*, pv.id as variant_id, pv.price FROM products p LEFT JOIN product_variants pv ON pv.executor_id=? AND pv.product_id=p.id LIMIT 3', [req.user.id]);

  if (dealers.length === 0 || products.length === 0) {
    return res.json({ success: false, message: 'Нет диллеров или товаров для создания тестовых данных' });
  }

  let inserted = 0;
  dealers.slice(0, 2).forEach(dealer => {
    products.slice(0, 2).forEach(product => {
      try {
        if (!product.variant_id) return;
        const r = db.runQuery(
          'INSERT INTO dealer_requests (dealer_id,executor_id,product_id,variant_id,quantity,status,created_at) VALUES (?,?,?,?,?,?,datetime("now"))',
          [dealer.id, req.user.id, product.id, product.variant_id, Math.floor(Math.random() * 5) + 1, 'dealer_pending']
        );
        inserted++;
      } catch {}
    });
  });

  res.json({ success: true, inserted });
});

// ─── MODEL REQUESTS ───────────────────────────────────────────────────────
router.get('/model-requests', requireAuth, (req, res) => {
  const db = getDb();
  const rows = db.queryAll('SELECT mr.*, vm.name as model_name FROM verified_model_requests mr LEFT JOIN verified_models vm ON vm.id=mr.model_id WHERE mr.user_id=?', [req.user.id]);
  res.json({ requests: rows });
});

router.post('/model-requests', requireAuth, (req, res) => {
  const db = getDb();
  const { model_name, model_description, action } = req.body;
  const r = db.runQuery('INSERT INTO verified_model_requests (user_id,model_name,model_description,action) VALUES (?,?,?,?)',
    [req.user.id, model_name||null, model_description||null, action||'add']);
  res.json({ success: true, id: r.lastInsertRowid });
});

module.exports = router;
