const jwt = require('jsonwebtoken');
const SECRET = process.env.JWT_SECRET || 'nightingale_secret_2024';

function requireAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: 'Требуется авторизация' });
  try {
    const token = auth.replace('Bearer ', '');
    req.user = jwt.verify(token, SECRET);
    next();
  } catch (e) {
    res.status(401).json({ error: 'Недействительный токен' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Требуется авторизация' });
    if (!roles.includes(req.user.role))
      return res.status(403).json({ error: 'Недостаточно прав' });
    next();
  };
}

module.exports = { requireAuth, requireRole };
