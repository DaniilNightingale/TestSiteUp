const router = require('express').Router();
const { getDb } = require('../database');
const { requireAuth, requireRole } = require('../middleware/auth');

router.get('/', requireAuth, (req, res) => {
  const db = getDb();
  const notes = db.queryAll('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 50', [req.user.id]);
  const unread = db.queryOne('SELECT COUNT(*) as cnt FROM notifications WHERE user_id=? AND is_read=0', [req.user.id]);
  res.json({ notifications: notes, unread_count: unread?.cnt || 0 });
});

router.put('/:id/read', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
  res.json({ success: true });
});

router.put('/read-all', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery('UPDATE notifications SET is_read=1 WHERE user_id=?', [req.user.id]);
  res.json({ success: true });
});

router.delete('/:id', requireAuth, (req, res) => {
  const db = getDb();
  db.runQuery('DELETE FROM notifications WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
  res.json({ success: true });
});

module.exports = router;
