const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const UPLOAD_DIR = path.join(__dirname, '../../uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// POST /api/upload — загрузка файла через base64
// Принимает: { data: "data:image/jpeg;base64,...", filename: "photo.jpg" }
router.post('/', requireAuth, (req, res) => {
  try {
    const { data, filename } = req.body;
    if (!data) return res.status(400).json({ error: 'Нет данных файла' });

    // Парсим base64
    const matches = data.match(/^data:([A-Za-z-+/]+);base64,(.+)$/);
    if (!matches) return res.status(400).json({ error: 'Неверный формат base64' });

    const mimeType = matches[1];
    const base64Data = matches[2];
    const buffer = Buffer.from(base64Data, 'base64');

    // Проверка размера (max 5MB)
    if (buffer.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'Файл слишком большой (максимум 5 МБ)' });
    }

    // Проверка типа
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(mimeType)) {
      return res.status(400).json({ error: 'Разрешены только изображения (JPEG, PNG, GIF, WEBP)' });
    }

    // Генерируем имя файла
    const ext = mimeType.split('/')[1].replace('jpeg', 'jpg');
    const hash = crypto.randomBytes(12).toString('hex');
    const fname = `${Date.now()}_${hash}.${ext}`;
    const fpath = path.join(UPLOAD_DIR, fname);

    fs.writeFileSync(fpath, buffer);

    const url = `/uploads/${fname}`;
    res.json({ success: true, url });
  } catch (e) {
    console.error('Upload error:', e.message);
    res.status(500).json({ error: 'Ошибка загрузки файла' });
  }
});

// POST /api/upload/avatar — загрузка аватара (max 3MB)
router.post('/avatar', requireAuth, (req, res) => {
  try {
    const { data } = req.body;
    if (!data) return res.status(400).json({ error: 'Нет данных' });

    const matches = data.match(/^data:([A-Za-z-+/]+);base64,(.+)$/);
    if (!matches) return res.status(400).json({ error: 'Неверный формат' });

    const buffer = Buffer.from(matches[2], 'base64');
    if (buffer.length > 3 * 1024 * 1024) {
      return res.status(400).json({ error: 'Аватар не должен превышать 3 МБ' });
    }

    const ext = matches[1].split('/')[1].replace('jpeg', 'jpg');
    const fname = `avatar_${req.user.id}_${Date.now()}.${ext}`;
    const fpath = path.join(UPLOAD_DIR, fname);
    fs.writeFileSync(fpath, buffer);

    const url = `/uploads/${fname}`;

    // Сохраняем в БД
    const { getDb } = require('../database');
    const db = getDb();
    db.runQuery('UPDATE users SET avatar_url=? WHERE id=?', [url, req.user.id]);

    res.json({ success: true, url });
  } catch (e) {
    res.status(500).json({ error: 'Ошибка загрузки аватара' });
  }
});

module.exports = router;
