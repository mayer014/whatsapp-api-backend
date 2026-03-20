const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');
const router = express.Router();

router.use(authMiddleware, adminMiddleware);

router.get('/stats', (req, res) => {
  const db = getDb();
  const totalUsers = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  const totalInstances = db.prepare('SELECT COUNT(*) as c FROM instances').get().c;
  const connectedInstances = db.prepare("SELECT COUNT(*) as c FROM instances WHERE status = 'connected'").get().c;
  const totalRequests = db.prepare('SELECT COUNT(*) as c FROM request_logs').get().c;
  const today = new Date().toISOString().split('T')[0];
  const todayRequests = db.prepare("SELECT COUNT(*) as c FROM request_logs WHERE created_at >= ?").get(today).c;
  res.json({ totalUsers, totalInstances, connectedInstances, totalRequests, todayRequests });
});

router.get('/users', (req, res) => {
  const db = getDb();
  const users = db.prepare('SELECT id, email, name, role, is_active, max_instances, created_at FROM users ORDER BY created_at DESC').all();
  res.json(users);
});

router.post('/users', (req, res) => {
  const { email, password, name, maxInstances } = req.body;
  if (!email || !password || !name) return res.status(400).json({ error: 'Campos obrigatórios' });
  const db = getDb();
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) return res.status(409).json({ error: 'Email já existe' });
  const id = uuidv4();
  const hash = bcrypt.hashSync(password, 10);
  db.prepare('INSERT INTO users (id, email, password, name, max_instances) VALUES (?,?,?,?,?)').run(id, email, hash, name, maxInstances || 3);
  const user = db.prepare('SELECT id, email, name, role, is_active, max_instances, created_at FROM users WHERE id = ?').get(id);
  res.status(201).json(user);
});

router.put('/users/:id', (req, res) => {
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
  const { name, email, is_active, max_instances, role } = req.body;
  db.prepare('UPDATE users SET name=?, email=?, is_active=?, max_instances=?, role=? WHERE id=?').run(
    name ?? user.name, email ?? user.email, is_active ?? user.is_active, max_instances ?? user.max_instances, role ?? user.role, req.params.id
  );
  res.json({ success: true });
});

router.delete('/users/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  res.json({ message: 'Usuário removido' });
});

router.get('/logs', (req, res) => {
  const db = getDb();
  const { userId, instanceId } = req.query;
  let query = 'SELECT * FROM request_logs';
  const params = [];
  const conditions = [];
  if (userId) { conditions.push('user_id = ?'); params.push(userId); }
  if (instanceId) { conditions.push('instance_id = ?'); params.push(instanceId); }
  if (conditions.length) query += ' WHERE ' + conditions.join(' AND ');
  query += ' ORDER BY created_at DESC LIMIT 200';
  res.json(db.prepare(query).all(...params));
});

module.exports = router;
