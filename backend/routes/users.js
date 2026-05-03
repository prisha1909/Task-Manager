const express = require('express');
const db = require('../database');
const { authenticate, requireAdmin } = require('../middleware/auth');
const router = express.Router();
router.use(authenticate);

router.get('/', requireAdmin, async (req, res) => {
  try { res.json(await db.allAsync('SELECT id,name,email,role,created_at FROM users ORDER BY created_at DESC')); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:id', async (req, res) => {
  try {
    const user = await db.getAsync('SELECT id,name,email,role,created_at FROM users WHERE id=?', [req.params.id]);
    if (!user) return res.status(404).json({ error: 'Not found' });
    res.json(user);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', async (req, res) => {
  const tid = parseInt(req.params.id);
  if (req.user.id !== tid && req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
  try {
    const user = await db.getAsync('SELECT * FROM users WHERE id=?', [tid]);
    if (!user) return res.status(404).json({ error: 'Not found' });
    const name = req.body.name || user.name;
    const role = (req.user.role === 'admin' && req.body.role) ? req.body.role : user.role;
    await db.runAsync('UPDATE users SET name=?,role=? WHERE id=?', [name, role, tid]);
    res.json(await db.getAsync('SELECT id,name,email,role,created_at FROM users WHERE id=?', [tid]));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  const tid = parseInt(req.params.id);
  if (tid === req.user.id) return res.status(400).json({ error: 'Cannot delete yourself' });
  try {
    const r = await db.runAsync('DELETE FROM users WHERE id=?', [tid]);
    if (!r.changes) return res.status(404).json({ error: 'Not found' });
    res.json({ message: 'User deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
