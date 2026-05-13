const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'nightingale.db');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

let db = null;

function saveDb() {
  if (db) {
    const data = db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  }
}

setInterval(saveDb, 5000);
process.on('exit', saveDb);
process.on('SIGINT', () => { saveDb(); process.exit(0); });
process.on('SIGTERM', () => { saveDb(); process.exit(0); });

function getDb() { return db; }

async function initDb() {
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run('PRAGMA foreign_keys = ON;');

  // ─── USERS ───────────────────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'buyer',
    city TEXT,
    avatar_url TEXT,
    is_active INTEGER DEFAULT 1,
    is_blocked INTEGER DEFAULT 0,
    email_verified INTEGER DEFAULT 0,
    email_verify_code TEXT,
    registration_username TEXT,
    notes TEXT DEFAULT '',
    spent_total REAL DEFAULT 0,
    last_order_at TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )`);


  // --- MIGRATION: add missing columns for backward compatibility ---
  (() => {
    const _res = db.exec('PRAGMA table_info(users)');
    const _existing = _res[0] ? _res[0].values.map(v => v[1]) : [];
    const _migrations = [
      { col: 'username',              sql: 'ALTER TABLE users ADD COLUMN username TEXT' },
      { col: 'city',                  sql: 'ALTER TABLE users ADD COLUMN city TEXT' },
      { col: 'email_verified',        sql: 'ALTER TABLE users ADD COLUMN email_verified INTEGER DEFAULT 0' },
      { col: 'email_verify_code',     sql: 'ALTER TABLE users ADD COLUMN email_verify_code TEXT' },
      { col: 'registration_username', sql: 'ALTER TABLE users ADD COLUMN registration_username TEXT' },
      { col: 'notes',                 sql: "ALTER TABLE users ADD COLUMN notes TEXT DEFAULT ''" },
      { col: 'spent_total',           sql: 'ALTER TABLE users ADD COLUMN spent_total REAL DEFAULT 0' },
      { col: 'last_order_at',         sql: 'ALTER TABLE users ADD COLUMN last_order_at TEXT' },
      { col: 'blocked_pages',         sql: 'ALTER TABLE users ADD COLUMN blocked_pages TEXT DEFAULT NULL' },
    ];
    for (const m of _migrations) {
      if (!_existing.includes(m.col)) {
        try { db.run(m.sql); console.log('Migration: added column', m.col); } catch(e) {}
      }
    }
    try { db.run('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username)'); } catch(e) {}
  })();

  // --- MIGRATION: measurements new columns ---
  (() => {
    const _cols = db.exec('PRAGMA table_info(measurements)');
    const _existing = _cols[0] ? _cols[0].values.map(v => v[1]) : [];
    const _migs = [
      { col: 'source',             sql: 'ALTER TABLE measurements ADD COLUMN source TEXT' },
      { col: 'height_mm',          sql: 'ALTER TABLE measurements ADD COLUMN height_mm REAL' },
      { col: 'catalog_product_id', sql: 'ALTER TABLE measurements ADD COLUMN catalog_product_id INTEGER' },
      { col: 'model_link',         sql: 'ALTER TABLE measurements ADD COLUMN model_link TEXT' },
      { col: 'changed_by',          sql: 'ALTER TABLE measurements ADD COLUMN changed_by INTEGER' },
      { col: 'photo',               sql: 'ALTER TABLE measurements ADD COLUMN photo TEXT' },
      { col: 'width',              sql: 'ALTER TABLE measurements ADD COLUMN width INTEGER' },
      { col: 'depth',              sql: 'ALTER TABLE measurements ADD COLUMN depth INTEGER' },
    ];
    for (const m of _migs) {
      if (!_existing.includes(m.col)) {
        try { db.run(m.sql); console.log('Migration: added measurements.' + m.col); } catch(e) {}
      }
    }
  })();

  // ─── ACCESS PERMISSIONS per user ─────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS user_permissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    permission TEXT NOT NULL,
    granted_by INTEGER,
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  // ─── CATEGORIES ──────────────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    parent_id INTEGER,
    sort_order INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1
  )`);

  // ─── VERIFIED MODELS ─────────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS verified_models (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    added_by INTEGER,
    verified_by INTEGER,
    status TEXT DEFAULT 'active',
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS verified_model_products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    model_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS verified_model_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    model_id INTEGER,
    model_name TEXT,
    model_description TEXT,
    action TEXT DEFAULT 'add',
    status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  // ─── PRODUCTS (карточки товаров в каталоге) ───────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    cover_photo TEXT,
    first_creator_id INTEGER,
    sales_count INTEGER DEFAULT 0,
    category_id INTEGER,
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )`);

  // Характеристики товара, добавленные исполнителем
  db.run(`CREATE TABLE IF NOT EXISTS product_variants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    executor_id INTEGER NOT NULL,
    description TEXT,
    price REAL NOT NULL DEFAULT 0,
    height REAL,
    is_painted INTEGER DEFAULT 0,
    is_printed INTEGER DEFAULT 0,
    is_verified_model INTEGER DEFAULT 0,
    is_3d_modeling INTEGER DEFAULT 0,
    images_json TEXT DEFAULT '[]',
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  // ─── DEALER PRODUCTS (товары у диллеров) ─────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS dealer_products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dealer_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    variant_id INTEGER,
    executor_id INTEGER,
    base_price REAL NOT NULL,
    sale_price REAL,
    stock INTEGER DEFAULT 0,
    status TEXT DEFAULT 'active',
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  // ─── EXECUTOR PROFILES ───────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS executor_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER UNIQUE NOT NULL,
    description TEXT,
    services_json TEXT DEFAULT '[]',
    price_from REAL,
    price_to REAL,
    time_from INTEGER,
    time_to INTEGER,
    rating REAL DEFAULT 0,
    reviews_count INTEGER DEFAULT 0,
    orders_count INTEGER DEFAULT 0,
    is_verified INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  // ─── PORTFOLIO ───────────────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS portfolio_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    executor_id INTEGER NOT NULL,
    order_id INTEGER,
    executor_images_json TEXT DEFAULT '[]',
    buyer_photo TEXT,
    buyer_review TEXT,
    buyer_rating INTEGER,
    review_id INTEGER,
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  // ─── REVIEWS ─────────────────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    reviewer_id INTEGER NOT NULL,
    target_executor_id INTEGER NOT NULL,
    rating INTEGER NOT NULL,
    comment TEXT,
    photo TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  // ─── ORDERS ──────────────────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    buyer_id INTEGER NOT NULL,
    title TEXT,
    status TEXT NOT NULL DEFAULT 'pending_payment',
    total_amount REAL DEFAULT 0,
    discount_amount REAL DEFAULT 0,
    final_amount REAL DEFAULT 0,
    notes TEXT,
    city TEXT,
    guarantee_executor INTEGER DEFAULT 0,
    guarantee_delivery INTEGER DEFAULT 0,
    promo_code TEXT,
    order_type TEXT DEFAULT 'cart',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER,
    variant_id INTEGER,
    executor_id INTEGER,
    quantity INTEGER DEFAULT 1,
    price REAL NOT NULL,
    item_type TEXT DEFAULT 'product'
  )`);

  // ─── CUSTOM ORDERS (конструктор заказа) ──────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS custom_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    buyer_id INTEGER NOT NULL,
    title TEXT,
    description TEXT,
    use_own_model INTEGER DEFAULT 0,
    need_modeling INTEGER DEFAULT 0,
    model_product_id INTEGER,
    model_photo TEXT,
    reference_links TEXT,
    photo TEXT,
    notes TEXT DEFAULT '',
    status TEXT DEFAULT 'discussion',
    total_price REAL DEFAULT 0,
    guarantee_added INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS custom_order_executors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    custom_order_id INTEGER NOT NULL,
    executor_id INTEGER NOT NULL,
    tz TEXT DEFAULT '',
    price REAL DEFAULT 0,
    time_days INTEGER DEFAULT 0,
    confirmed INTEGER DEFAULT 0,
    refused INTEGER DEFAULT 0,
    tz_locked_until TEXT,
    price_locked_until TEXT,
    time_locked_until TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS custom_order_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    custom_order_id INTEGER NOT NULL,
    sender_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  // ─── MEASUREMENTS (замеры) ────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS measurements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    requester_id INTEGER NOT NULL,
    title TEXT,
    city TEXT,
    height REAL,
    height_mm REAL,
    source TEXT,
    catalog_product_id INTEGER,
    model_link TEXT,
    address TEXT,
    notes TEXT,
    status TEXT DEFAULT 'pending',
    accepted_by INTEGER,
    accepted_at TEXT,
    completed_by INTEGER,
    completed_at TEXT,
    rejected_at TEXT,
    auto_reject_at TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  // ─── REQUESTS (запросы к администратору) ─────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    requester_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    city TEXT,
    request_type TEXT NOT NULL,
    description TEXT,
    status TEXT DEFAULT 'pending',
    admin_comment TEXT,
    related_id INTEGER,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )`);

  // ─── CART ─────────────────────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS cart_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    product_id INTEGER,
    variant_id INTEGER,
    quantity INTEGER DEFAULT 1,
    added_at TEXT DEFAULT (datetime('now'))
  )`);

  // ─── FAVORITES ────────────────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS favorites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    product_id INTEGER,
    executor_id INTEGER,
    item_type TEXT NOT NULL DEFAULT 'product',
    added_at TEXT DEFAULT (datetime('now')),
    UNIQUE(user_id, product_id, executor_id)
  )`);

  // ─── CHATS ────────────────────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS chats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT DEFAULT 'direct',
    custom_order_id INTEGER,
    title TEXT,
    is_broadcast INTEGER DEFAULT 0,
    broadcast_target TEXT DEFAULT 'all',
    created_by INTEGER,
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS chat_participants (
    chat_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    is_pinned INTEGER DEFAULT 0,
    is_hidden INTEGER DEFAULT 0,
    joined_at TEXT DEFAULT (datetime('now')),
    PRIMARY KEY(chat_id, user_id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    chat_id INTEGER NOT NULL,
    sender_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    is_read INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  // ─── BLACKLIST ────────────────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS blacklist (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    blocked_user_id INTEGER NOT NULL,
    reason TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(user_id, blocked_user_id)
  )`);

  // ─── NOTIFICATIONS ────────────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL DEFAULT 'info',
    title TEXT NOT NULL,
    body TEXT,
    is_read INTEGER DEFAULT 0,
    data_json TEXT DEFAULT '{}',
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  // ─── PROMOTIONS & PRICE SETTINGS ─────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS promotions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    banner_url TEXT,
    discount_type TEXT DEFAULT 'percent',
    discount_value REAL NOT NULL DEFAULT 0,
    product_id INTEGER,
    category_id INTEGER,
    starts_at TEXT,
    ends_at TEXT,
    is_active INTEGER DEFAULT 1,
    created_by INTEGER,
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS promo_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    discount_type TEXT DEFAULT 'percent',
    discount_value REAL NOT NULL DEFAULT 0,
    max_uses INTEGER DEFAULT 1,
    used_count INTEGER DEFAULT 0,
    expires_at TEXT,
    is_active INTEGER DEFAULT 1,
    created_by INTEGER,
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS price_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT UNIQUE NOT NULL,
    value TEXT NOT NULL,
    description TEXT,
    updated_at TEXT DEFAULT (datetime('now'))
  )`);

  // ─── USER MODELS (покупатель продаёт 3д модели) ───────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS user_models (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL,
    completed_order_id INTEGER,
    name TEXT NOT NULL,
    description TEXT,
    commission_percent REAL DEFAULT 0,
    download_link TEXT,
    verified_model_id INTEGER,
    total_earned REAL DEFAULT 0,
    status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS user_model_requisites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER UNIQUE NOT NULL,
    requisites TEXT,
    updated_at TEXT DEFAULT (datetime('now'))
  )`);

  // ─── PAYMENT SETTINGS ────────────────────────────────────────────────────
  db.run(`CREATE TABLE IF NOT EXISTS payment_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    payment_text TEXT DEFAULT 'Переведите сумму по реквизитам',
    qr_image TEXT,
    guarantee_executor_percent REAL DEFAULT 5,
    guarantee_delivery_percent REAL DEFAULT 3,
    price_coefficient REAL DEFAULT 1.0,
    commission_services REAL DEFAULT 2.0,
    commission_products REAL DEFAULT 3.0,
    updated_at TEXT DEFAULT (datetime('now'))
  )`);

  // ─── HELPERS ──────────────────────────────────────────────────────────────
  db.queryAll = (sql, params = []) => {
    try {
      const stmt = db.prepare(sql);
      stmt.bind(params);
      const rows = [];
      while (stmt.step()) rows.push(stmt.getAsObject());
      stmt.free();
      return rows;
    } catch (e) {
      console.error('queryAll error:', e.message, '\nSQL:', sql);
      return [];
    }
  };

  db.queryOne = (sql, params = []) => db.queryAll(sql, params)[0] || null;

  db.runQuery = (sql, params = []) => {
    try {
      db.run(sql, params);
      const res = db.exec('SELECT last_insert_rowid() as id');
      const id = res[0] ? res[0].values[0][0] : null;
      saveDb();
      return { lastInsertRowid: id, changes: db.getRowsModified() };
    } catch (e) {
      console.error('runQuery error:', e.message, '\nSQL:', sql);
      throw e;
    }
  };

  // ─── SEED ─────────────────────────────────────────────────────────────────
  const admin = db.queryOne("SELECT id FROM users WHERE email = 'admin@nightingale.ru'");
  if (!admin) {
    const hash = bcrypt.hashSync('Admin123!', 10);
    db.runQuery(`INSERT INTO users (username,email,password_hash,role,registration_username,email_verified)
      VALUES (?,?,?,'admin',?,1)`,
      ['admin','admin@nightingale.ru',hash,'admin']);
    console.log('✅ Seeded admin: admin@nightingale.ru / Admin123!');
  }

  const cats = db.queryOne('SELECT id FROM categories LIMIT 1');
  if (!cats) {
    const categories = [
      ['3Д Печать','3d-print'],['Покраска','painting'],['3Д Моделирование','3d-modeling'],
      ['Обработка','processing'],['Аренда оборудования','equipment-rental'],['Готовые товары','ready-goods'],
    ];
    for (const [name, slug] of categories) {
      db.runQuery('INSERT INTO categories (name, slug) VALUES (?, ?)', [name, slug]);
    }
  }

  const pSettings = db.queryOne('SELECT id FROM payment_settings LIMIT 1');
  if (!pSettings) {
    db.runQuery(`INSERT INTO payment_settings (payment_text) VALUES (?)`,
      ['Переведите указанную сумму по реквизитам. После оплаты нажмите кнопку "Оплачено".']);
  }

  const priceSettings = [
    ['price_coefficient','1.0','Коэффициент цен'],
    ['commission_services','2.0','Комиссия на услуги (%)'],
    ['commission_products','3.0','Комиссия на товары (%)'],
    ['guarantee_executor_percent','5.0','Гарантия исполнителя (%)'],
    ['guarantee_delivery_percent','3.0','Гарантия доставки (%)'],
    ['measurement_accept_hours','24','Время на принятие замера (часов)'],
  ];
  for (const [key, value, desc] of priceSettings) {
    const ex = db.queryOne('SELECT id FROM price_settings WHERE key=?', [key]);
    if (!ex) db.runQuery('INSERT INTO price_settings (key,value,description) VALUES (?,?,?)', [key,value,desc]);
  }



  // --- MIGRATION: custom_orders.chat_id, messages.is_system, chats.name ---
  (() => {
    const _cols1 = db.exec('PRAGMA table_info(custom_orders)');
    const _ex1 = _cols1[0] ? _cols1[0].values.map(v => v[1]) : [];
    if (!_ex1.includes('chat_id')) { try { db.run('ALTER TABLE custom_orders ADD COLUMN chat_id INTEGER'); } catch(e){} }

    const _cols2 = db.exec('PRAGMA table_info(messages)');
    const _ex2 = _cols2[0] ? _cols2[0].values.map(v => v[1]) : [];
    if (!_ex2.includes('is_system')) { try { db.run('ALTER TABLE messages ADD COLUMN is_system INTEGER DEFAULT 0'); } catch(e){} }

    // executor_profiles service flags
    const _epCols = db.exec("PRAGMA table_info(executor_profiles)")[0]?.values?.map(r=>r[1]) || [];
    ['has_print','has_paint','has_modeling','has_equipment','only_complex'].forEach(col => {
      if (!_epCols.includes(col)) { try { db.run('ALTER TABLE executor_profiles ADD COLUMN '+col+' INTEGER DEFAULT 0'); } catch(e){} }
    });

    const _cols3 = db.exec('PRAGMA table_info(chats)');
    const _ex3 = _cols3[0] ? _cols3[0].values.map(v => v[1]) : [];
    if (!_ex3.includes('name')) { try { db.run('ALTER TABLE chats ADD COLUMN name TEXT'); } catch(e){} }
    if (!_ex3.includes('last_message')) { try { db.run('ALTER TABLE chats ADD COLUMN last_message TEXT'); } catch(e){} }

    // ─── custom_orders migrations ───────────────────────────────────────────
    const _co = db.exec('PRAGMA table_info(custom_orders)')[0]?.values?.map(r=>r[1]) || [];
    if (!_co.includes('guarantee_percent')) { try { db.run('ALTER TABLE custom_orders ADD COLUMN guarantee_percent REAL DEFAULT 0'); } catch(e){} }

    // ─── custom_order_executors migrations ──────────────────────────────────
    const _coe = db.exec('PRAGMA table_info(custom_order_executors)')[0]?.values?.map(r=>r[1]) || [];
    if (!_coe.includes('work_status')) { try { db.run('ALTER TABLE custom_order_executors ADD COLUMN work_status TEXT DEFAULT \'waiting\''); } catch(e){} }

    // ─── requests migrations ─────────────────────────────────────────────────
    const _rq = db.exec('PRAGMA table_info(requests)')[0]?.values?.map(r=>r[1]) || [];
    if (!_rq.includes('type'))            { try { db.run('ALTER TABLE requests ADD COLUMN type TEXT'); } catch(e){} }
    if (!_rq.includes('body'))            { try { db.run('ALTER TABLE requests ADD COLUMN body TEXT'); } catch(e){} }
    if (!_rq.includes('custom_order_id')) { try { db.run('ALTER TABLE requests ADD COLUMN custom_order_id INTEGER'); } catch(e){} }
    if (!_ex3.includes('last_message_at')) { try { db.run('ALTER TABLE chats ADD COLUMN last_message_at TEXT'); } catch(e){} }

    const _cols4 = db.exec('PRAGMA table_info(orders)');
    const _ex4 = _cols4[0] ? _cols4[0].values.map(v => v[1]) : [];
    if (!_ex4.includes('order_type')) { try { db.run("ALTER TABLE orders ADD COLUMN order_type TEXT DEFAULT 'cart'"); } catch(e){} }
    if (!_ex4.includes('title')) { try { db.run('ALTER TABLE orders ADD COLUMN title TEXT'); } catch(e){} }
    if (!_ex4.includes('city')) { try { db.run('ALTER TABLE orders ADD COLUMN city TEXT'); } catch(e){} }
    if (!_ex4.includes('buyer_city')) { try { db.run('ALTER TABLE orders ADD COLUMN buyer_city TEXT'); } catch(e){} }
    if (!_ex4.includes('executor_city')) { try { db.run('ALTER TABLE orders ADD COLUMN executor_city TEXT'); } catch(e){} }
    if (!_ex4.includes('platform_commission')) { try { db.run('ALTER TABLE orders ADD COLUMN platform_commission REAL DEFAULT 0'); } catch(e){} }
    if (!_ex4.includes('extra_services')) { try { db.run("ALTER TABLE orders ADD COLUMN extra_services TEXT DEFAULT '{}'"); } catch(e){} }
  })();

  // ─── SEED TEST DATA ──────────────────────────────────────────────────────
  const testUsersExist = db.queryOne("SELECT id FROM users WHERE username='buyer1' AND email='buyer1@test.ru'");
  if (!testUsersExist) {
    const hash2 = bcrypt.hashSync('test123', 10);
    db.runQuery("INSERT OR IGNORE INTO users (username,email,password_hash,role,city,registration_username,email_verified) VALUES ('buyer1','buyer1@test.ru',?,'buyer','Москва','buyer1',1)", [hash2]);
    db.runQuery("INSERT OR IGNORE INTO users (username,email,password_hash,role,city,registration_username,email_verified) VALUES ('executor1','executor1@test.ru',?,'executor','Санкт-Петербург','executor1',1)", [hash2]);
    db.runQuery("INSERT OR IGNORE INTO users (username,email,password_hash,role,city,registration_username,email_verified) VALUES ('dealer1','dealer1@test.ru',?,'dealer','Казань','dealer1',1)", [hash2]);
    console.log('✅ Seeded test users (buyer1, executor1, dealer1) / test123');

    // Executor profile
    const execUser = db.queryOne("SELECT id FROM users WHERE username='executor1'");
    if (execUser) {
      db.runQuery("INSERT OR IGNORE INTO executor_profiles (user_id,description,price_from,price_to,time_from,time_to,rating,orders_count) VALUES (?,?,?,?,?,?,?,?)",
        [execUser.id, 'Профессиональный исполнитель 3D печати. Опыт 5 лет.', 500, 5000, 3, 14, 4.8, 12]);
    }

    // Products
    const p1 = db.runQuery("INSERT INTO products (name,description,first_creator_id,sales_count,is_active) VALUES ('Фигурка персонажа (стандарт)','Высококачественная 3D печать и покраска фигурок по фотографии',1,24,1)");
    const p2 = db.runQuery("INSERT INTO products (name,description,first_creator_id,sales_count,is_active) VALUES ('Бюст персонажа','Детализированный бюст из смолы с ручной покраской',1,15,1)");
    const p3 = db.runQuery("INSERT INTO products (name,description,first_creator_id,sales_count,is_active) VALUES ('Диорама','Сложная сцена с несколькими персонажами',1,7,1)");

    if (execUser) {
      db.runQuery("INSERT INTO product_variants (product_id,executor_id,description,price,height,is_painted,is_printed,is_verified_model,is_3d_modeling,is_active) VALUES (?,?,?,?,?,?,?,?,?,?)",
        [p1.lastInsertRowid, execUser.id, 'Печать из PETG, акриловая покраска, лак', 2500, 150, 1, 1, 0, 0, 1]);
      db.runQuery("INSERT INTO product_variants (product_id,executor_id,description,price,height,is_painted,is_printed,is_verified_model,is_3d_modeling,is_active) VALUES (?,?,?,?,?,?,?,?,?,?)",
        [p2.lastInsertRowid, execUser.id, 'Смоляной бюст, профессиональная покраска', 4500, 200, 1, 1, 1, 0, 1]);
      db.runQuery("INSERT INTO product_variants (product_id,executor_id,description,price,height,is_painted,is_printed,is_verified_model,is_3d_modeling,is_active) VALUES (?,?,?,?,?,?,?,?,?,?)",
        [p3.lastInsertRowid, execUser.id, 'Полная диорама из смолы с подсветкой', 12000, 300, 1, 1, 0, 1, 1]);
    }

    // Orders
    const buyerUser = db.queryOne("SELECT id FROM users WHERE username='buyer1'");
    if (buyerUser && execUser) {
      db.runQuery("INSERT INTO orders (buyer_id,title,status,total_amount,final_amount,notes,city,order_type) VALUES (?,?,?,?,?,?,?,?)",
        [buyerUser.id, 'Фигурка персонажа (стандарт)', 'in_progress', 2500, 2500, 'Хочу фигурку Гея из Nier', 'Москва', 'cart']);
      db.runQuery("INSERT INTO orders (buyer_id,title,status,total_amount,final_amount,notes,city,order_type) VALUES (?,?,?,?,?,?,?,?)",
        [buyerUser.id, 'Бюст персонажа', 'paid', 4500, 4500, '', 'Санкт-Петербург', 'cart']);
      db.runQuery("INSERT INTO orders (buyer_id,title,status,total_amount,final_amount,notes,city,order_type) VALUES (?,?,?,?,?,?,?,?)",
        [buyerUser.id, 'Диорама', 'done', 12000, 12000, 'Заказ выполнен отлично!', 'Москва', 'cart']);
    }

    // Measurements
    if (buyerUser) {
      db.runQuery("INSERT INTO measurements (requester_id,title,city,height,source,height_mm,notes,status) VALUES (?,?,?,?,?,?,?,?)",
        [buyerUser.id, 'Наруто Узумаки', 'Москва', 0.25, 'Аниме Naruto', 250, 'Хочу в позе «Расенган»', 'pending']);
      db.runQuery("INSERT INTO measurements (requester_id,title,city,height,source,height_mm,notes,status) VALUES (?,?,?,?,?,?,?,?)",
        [buyerUser.id, 'Геральт из Ривии', 'Казань', 0.3, 'Игра The Witcher 3', 300, 'С мечами за спиной', 'accepted']);
      db.runQuery("INSERT INTO measurements (requester_id,title,city,height,source,height_mm,notes,status) VALUES (?,?,?,?,?,?,?,?)",
        [buyerUser.id, 'Дарт Вейдер', 'Санкт-Петербург', 0.4, 'Фильм Star Wars', 400, 'Классическая поза', 'completed']);
    }

    // Requests
    if (buyerUser) {
      db.runQuery("INSERT INTO requests (requester_id,title,request_type,description,status,city) VALUES (?,?,?,?,?,?)",
        [buyerUser.id, 'Добавить новую модель персонажа', 'add_model', 'Прошу добавить модель персонажа из игры Genshin Impact', 'pending', 'Москва']);
      db.runQuery("INSERT INTO requests (requester_id,title,request_type,description,status,city) VALUES (?,?,?,?,?,?)",
        [buyerUser.id, 'Спор по заказу #1', 'dispute', 'Исполнитель не выполнил работу в срок', 'accepted', 'Москва']);
      db.runQuery("INSERT INTO requests (requester_id,title,request_type,description,status,city) VALUES (?,?,?,?,?,?)",
        [buyerUser.id, 'Изменить права доступа', 'change_role', 'Хочу получить права исполнителя', 'completed', 'Москва']);
    }

    // Verified models
    db.runQuery("INSERT INTO verified_models (name,description,added_by,status) VALUES (?,?,?,?)",
      ['2B из NieR:Automata', 'Высокодетализированная модель 2B, оптимизирована для FDM печати', 1, 'active']);
    db.runQuery("INSERT INTO verified_models (name,description,added_by,status) VALUES (?,?,?,?)",
      ['Мандалорец (The Mandalorian)', 'Полный комплект брони Мандалорца из сериала Disney+', 1, 'active']);
    db.runQuery("INSERT INTO verified_models (name,description,added_by,status) VALUES (?,?,?,?)",
      ['Геральт из Ривии', 'Детализированная модель Геральта в доспехах, проверена на принт', 1, 'active']);

    console.log('✅ Seeded test data: products, orders, measurements, requests, models');
  }

  saveDb();
  console.log('✅ Database ready');
  return db;
}

module.exports = { initDb, getDb, saveDb };