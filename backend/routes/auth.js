const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../database');
const { JWT_SECRET } = require('../middleware/auth');
const router = express.Router();

router.post('/signup', async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password required' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Invalid email' });
  try {
    const count = await db.getAsync('SELECT COUNT(*) as c FROM users');
    const assignedRole = count.c === 0 ? 'admin' : (role === 'admin' ? 'admin' : 'member');
    const hashed = await require('bcryptjs').hash(password, 10);
    const result = await db.runAsync('INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)', [name, email.toLowerCase(), hashed, assignedRole]);
    const user = await db.getAsync('SELECT id,name,email,role,created_at FROM users WHERE id=?', [result.lastID]);
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ user, token });
  } catch (err) {
    if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'Email already registered' });
    res.status(500).json({ error: err.message });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  try {
    const user = await db.getAsync('SELECT * FROM users WHERE email=?', [email.toLowerCase()]);
    if (!user || !(await require('bcryptjs').compare(password, user.password))) return res.status(401).json({ error: 'Invalid email or password' });
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
    const { password: _, ...u } = user;
    res.json({ user: u, token });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/me', require('../middleware/auth').authenticate, async (req, res) => {
  try {
    const user = await db.getAsync('SELECT id,name,email,role,created_at FROM users WHERE id=?', [req.user.id]);
    if (!user) return res.status(404).json({ error: 'Not found' });
    res.json(user);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
