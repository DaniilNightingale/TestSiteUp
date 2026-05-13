const router = require('express').Router();
const { getDb } = require('../database');
const { requireAuth, requireRole } = require('../middleware/auth');

// ─── GET /api/products ── каталог ────────────────────────────────────────
router.get('/', (req, res) => {
  const db = getDb();
  const { search, category_id, page = 1, limit = 20, user_id } = req.query;
  let where = 'WHERE p.is_active=1';
  const params = [];
  if (search) { where += ' AND p.name LIKE ?'; params.push(`%${search}%`); }
  if (category_id) { where += ' AND p.category_id=?'; params.push(+category_id); }
  const offset = (page - 1) * limit;
  const total = db.queryOne(`SELECT COUNT(*) as cnt FROM products p ${where}`, params);
  const products = db.queryAll(`
    SELECT p.*, c.name as category_name
    FROM products p
    LEFT JOIN categories c ON c.id=p.category_id
    ${where} ORDER BY p.created_at DESC LIMIT ? OFFSET ?
  `, [...params, +limit, offset]);

  // Для каждого продукта — диапазон цен
  const result = products.map(prod => {
    const variants = db.queryAll('SELECT * FROM product_variants WHERE product_id=? AND is_active=1', [prod.id]);
    const prices = variants.map(v => v.price).filter(Boolean);
    const coeff = getCoeff(db);
    return {
      ...prod,
      price_from: prices.length ? Math.min(...prices) * coeff : 0,
      price_to: prices.length ? Math.max(...prices) * coeff : 0,
      variants_count: variants.length,
    };
  });

  res.json({ products: result, total: total?.cnt || 0 });
});

function getCoeff(db) {
  const s = db.queryOne("SELECT value FROM price_settings WHERE key='price_coefficient'");
  return s ? parseFloat(s.value) : 1;
}

// GET /api/products/:id — один продукт с вариантами
router.get('/:id', (req, res) => {
  const db = getDb();
  const product = db.queryOne('SELECT * FROM products WHERE id=?', [req.params.id]);
  if (!product) return res.status(404).json({ error: 'Не найден' });
  const variants = db.queryAll(`
    SELECT pv.*, u.username as executor_name, u.avatar_url as executor_avatar
    FROM product_variants pv
    JOIN users u ON u.id=pv.executor_id
    WHERE pv.product_id=? AND pv.is_active=1
  `, [product.id]);
  const coeff = getCoeff(db);
  const variantsWithPrice = variants.map(v => ({ ...v, display_price: v.price * coeff, images: JSON.parse(v.images_json || '[]') }));
  res.json({ product, variants: variantsWithPrice });
});

// POST /api/products — создать карточку товара
router.post('/', requireAuth, (req, res) => {
  const db = getDb();
  const { name, description, category_id } = req.body;
  if (!name) return res.status(400).json({ error: 'Название обязательно' });
  const r = db.runQuery(
    'INSERT INTO products (name,description,category_id,first_creator_id) VALUES (?,?,?,?)',
    [name, description || null, category_id || null, req.user.id]
  );
  res.json({ success: true, id: r.lastInsertRowid });
});

// PUT /api/products/:id — обновить
router.put('/:id', requireAuth, (req, res) => {
  const db = getDb();
  const { name, description, category_id, cover_photo, is_active } = req.body;
  const prod = db.queryOne('SELECT * FROM products WHERE id=?', [req.params.id]);
  if (!prod) return res.status(404).json({ error: 'Не найден' });
  if (req.user.role !== 'admin' && prod.first_creator_id !== req.user.id)
    return res.status(403).json({ error: 'Нет доступа' });
  db.runQuery(
    'UPDATE products SET name=COALESCE(?,name), description=COALESCE(?,description), category_id=COALESCE(?,category_id), cover_photo=COALESCE(?,cover_photo), is_active=COALESCE(?,is_active), updated_at=datetime("now") WHERE id=?',
    [name||null, description||null, category_id||null, cover_photo||null, is_active!==undefined?is_active:null, req.params.id]
  );
  res.json({ success: true });
});

// DELETE /api/products/:id
router.delete('/:id', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  db.runQuery('UPDATE products SET is_active=0 WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

// ─── VARIANTS ─────────────────────────────────────────────────────────────
// POST /api/products/:id/variants — добавить вариант (исполнитель)
router.post('/:id/variants', requireAuth, (req, res) => {
  const db = getDb();
  const { description, price, height, width_mm, length_mm, parts_count, production_time_days,
          is_painted, is_printed, is_verified_model, is_3d_modeling, images_json,
          resin_ml, min_resource_price } = req.body;
  if (!price) return res.status(400).json({ error: 'Цена обязательна' });
  const r = db.runQuery(
    `INSERT INTO product_variants
      (product_id,executor_id,description,price,height,width_mm,length_mm,parts_count,production_time_days,
       is_painted,is_printed,is_verified_model,is_3d_modeling,images_json,resin_ml,min_resource_price)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [req.params.id, req.user.id, description||null, price, height||null,
     width_mm||null, length_mm||null, parts_count||null, production_time_days||null,
     is_painted?1:0, is_printed?1:0, is_verified_model?1:0, is_3d_modeling?1:0, images_json||'[]',
     resin_ml||null, min_resource_price||null]
  );
  // Если первый вариант — установить cover_photo
  const prod = db.queryOne('SELECT * FROM products WHERE id=?', [req.params.id]);
  if (!prod.cover_photo && images_json) {
    try {
      const imgs = JSON.parse(images_json);
      if (imgs.length) db.runQuery('UPDATE products SET cover_photo=? WHERE id=?', [imgs[0], req.params.id]);
    } catch {}
  }
  res.json({ success: true, id: r.lastInsertRowid });
});

// PUT /api/products/variants/:vid — обновить вариант
router.put('/variants/:vid', requireAuth, (req, res) => {
  const db = getDb();
  const v = db.queryOne('SELECT * FROM product_variants WHERE id=?', [req.params.vid]);
  if (!v) return res.status(404).json({ error: 'Не найден' });
  if (req.user.role !== 'admin' && v.executor_id !== req.user.id)
    return res.status(403).json({ error: 'Нет доступа' });
  const { description, price, height, is_painted, is_printed, is_verified_model, is_3d_modeling, images_json, is_active } = req.body;
  db.runQuery(
    `UPDATE product_variants SET description=COALESCE(?,description), price=COALESCE(?,price), height=COALESCE(?,height),
     is_painted=COALESCE(?,is_painted), is_printed=COALESCE(?,is_printed), is_verified_model=COALESCE(?,is_verified_model),
     is_3d_modeling=COALESCE(?,is_3d_modeling), images_json=COALESCE(?,images_json), is_active=COALESCE(?,is_active)
     WHERE id=?`,
    [description||null, price||null, height||null, is_painted!==undefined?is_painted:null, is_printed!==undefined?is_printed:null,
     is_verified_model!==undefined?is_verified_model:null, is_3d_modeling!==undefined?is_3d_modeling:null,
     images_json||null, is_active!==undefined?is_active:null, req.params.vid]
  );
  res.json({ success: true });
});

// DELETE /api/products/variants/:vid
router.delete('/variants/:vid', requireAuth, (req, res) => {
  const db = getDb();
  const v = db.queryOne('SELECT * FROM product_variants WHERE id=?', [req.params.vid]);
  if (!v) return res.status(404).json({ error: 'Не найден' });
  if (req.user.role !== 'admin' && v.executor_id !== req.user.id)
    return res.status(403).json({ error: 'Нет доступа' });
  db.runQuery('UPDATE product_variants SET is_active=0 WHERE id=?', [req.params.vid]);
  res.json({ success: true });
});

// ─── MY VARIANTS (исполнитель) ─────────────────────────────────────────────
router.get('/my/variants', requireAuth, (req, res) => {
  const db = getDb();
  const variants = db.queryAll(`
    SELECT pv.*, p.name as product_name FROM product_variants pv
    JOIN products p ON p.id=pv.product_id
    WHERE pv.executor_id=? AND pv.is_active=1 ORDER BY pv.created_at DESC
  `, [req.user.id]);
  res.json({ variants });
});

// ─── FAVORITES ─────────────────────────────────────────────────────────────
router.get('/favorites/my', requireAuth, (req, res) => {
  const db = getDb();
  const favs = db.queryAll(`
    SELECT f.id, f.product_id, f.added_at, p.name, p.cover_photo
    FROM favorites f JOIN products p ON p.id=f.product_id
    WHERE f.user_id=? AND f.item_type='product'
  `, [req.user.id]);
  res.json({ favorites: favs });
});

router.post('/favorites/:id', requireAuth, (req, res) => {
  const db = getDb();
  try {
    db.runQuery('INSERT OR IGNORE INTO favorites (user_id,product_id,item_type) VALUES (?,?,?)',
      [req.user.id, req.params.id, 'product']);
    res.json({ success: true });
  } catch(e) { res.json({ success: true }); }
});

router.delete('/favorites/:id', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM favorites WHERE user_id=? AND product_id=?', [req.user.id, req.params.id]);
  res.json({ success: true });
});

// ─── CATEGORIES ────────────────────────────────────────────────────────────
router.get('/categories/all', (req, res) => {
  const db = getDb();
  const cats = db.queryAll('SELECT * FROM categories WHERE is_active=1 ORDER BY sort_order');
  res.json({ categories: cats });
});

router.post('/categories', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { name, slug } = req.body;
  if (!name || !slug) return res.status(400).json({ error: 'Поля обязательны' });
  const r = db.runQuery('INSERT INTO categories (name,slug) VALUES (?,?)', [name, slug]);
  res.json({ success: true, id: r.lastInsertRowid });
});

router.put('/categories/:id', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const { name, is_active } = req.body;
  db.runQuery('UPDATE categories SET name=COALESCE(?,name), is_active=COALESCE(?,is_active) WHERE id=?',
    [name||null, is_active!==undefined?is_active:null, req.params.id]);
  res.json({ success: true });
});

router.delete('/categories/:id', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM categories WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

module.exports = router;

// ─── GET /api/products/categories (alias) ────────────────────────────────
// ВАЖНО: этот маршрут должен быть ДО '/:id'
router.get('/categories', (req, res) => {
  const db = getDb();
  const cats = db.queryAll('SELECT * FROM categories WHERE is_active=1 ORDER BY sort_order, name');
  res.json({ categories: cats });
});

// ─── GET /api/products/:id/variants ──────────────────────────────────────
router.get('/:id/variants', (req, res) => {
  const db = getDb();
  const variants = db.queryAll(`
    SELECT pv.*,
      u.username as executor_username,
      u.avatar_url as executor_avatar,
      u.city as executor_city
    FROM product_variants pv
    JOIN users u ON u.id = pv.executor_id
    WHERE pv.product_id=? AND pv.is_active=1
  `, [req.params.id]);
  // Парсим фото
  const result = variants.map(v => ({
    ...v,
    photos: (() => { try { return JSON.parse(v.images_json || '[]'); } catch { return []; } })()
  }));
  res.json({ variants: result });
});

// ─── POST /api/products/:id/favorite ─────────────────────────────────────
router.post('/:id/favorite', requireAuth, (req, res) => {
  const db = getDb();
  try {
    db.runQuery('INSERT OR IGNORE INTO favorites (user_id, product_id) VALUES (?,?)', [req.user.id, req.params.id]);
    res.json({ success: true });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

// ─── DELETE /api/products/:id/favorite ───────────────────────────────────
router.delete('/:id/favorite', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM favorites WHERE user_id=? AND product_id=?', [req.user.id, req.params.id]);
  res.json({ success: true });
});

// ─── GET /api/products (my) с фильтром sort ───────────────────────────────
// Уже обрабатывается в '/' через параметры

// ─── POST /api/products/seed — тестовые данные (только dev) ────────────────
router.post('/seed', (req, res) => {
  const db = getDb();
  // Тестовые товары
  const testProducts = [
    { name: 'Фигурка Geralt из The Witcher 3', description: 'Высокодетализированная фигурка ведьмака', category_id: 1 },
    { name: 'Модель Tesla Model S', description: 'Масштабная копия электромобиля 1:18', category_id: 2 },
    { name: 'Шлем Железного Человека Mark 85', description: 'Полноразмерный шлем для косплея', category_id: 3 },
    { name: 'Дракон Дрогон из Game of Thrones', description: 'Фигурка дракона с расправленными крыльями', category_id: 1 },
    { name: 'Робот Wall-E', description: 'Милый робот-уборщик из мультфильма', category_id: 1 },
    { name: 'Меч Света из Kingdom Hearts', description: 'Ключ-клинок в натуральную величину', category_id: 4 },
    { name: 'Бэтмобиль Tumbler', description: 'Легендарный автомобиль Бэтмена', category_id: 2 },
    { name: 'Перчатка Бесконечности', description: 'Светящаяся перчатка Таноса с камнями', category_id: 3 },
  ];

  let inserted = 0;
  testProducts.forEach(p => {
    try {
      db.runQuery('INSERT INTO products (name, description, category_id, is_active) VALUES (?, ?, ?, 1)',
        [p.name, p.description, p.category_id]);
      inserted++;
    } catch {}
  });

  // Добавляем варианты (исполнители) для каждого товара
  const executors = db.queryAll('SELECT id FROM users WHERE role="executor" LIMIT 5');
  if (executors.length > 0) {
    const products = db.queryAll('SELECT id FROM products ORDER BY id DESC LIMIT ?', [inserted]);
    products.forEach(prod => {
      const executor = executors[Math.floor(Math.random() * executors.length)];
      const price = Math.floor(Math.random() * 8000) + 2000;
      try {
        db.runQuery(
          `INSERT INTO product_variants
            (product_id, executor_id, description, price, height, is_painted, is_printed, is_verified_model)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [prod.id, executor.id, 'Качественная печать PLA пластиком', price,
           Math.floor(Math.random() * 30) + 10, Math.random() > 0.5, 1, Math.random() > 0.7]
        );
      } catch {}
    });
  }

  res.json({ success: true, inserted });
});