const express = require('express');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const { getDb } = require('../database/db');
const { authMiddleware } = require('../middleware/auth');
const { startSession, getQR, stopSession, getSession } = require('../services/sessionManager');
const router = express.Router();

router.use(authMiddleware);

router.get('/', (req, res) => {
  const db = getDb();
  let rows;
  if (req.user.role === 'admin') {
    rows = db.prepare(`SELECT i.*, u.email as user_email, u.name as user_name FROM instances i LEFT JOIN users u ON i.user_id = u.id ORDER BY i.created_at DESC`).all();
  } else {
    rows = db.prepare('SELECT * FROM instances WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  }
  res.json(rows);
});

router.post('/', (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'Nome obrigatório' });
  const db = getDb();
  const user = db.prepare('SELECT max_instances FROM users WHERE id = ?').get(req.user.id);
  const count = db.prepare('SELECT COUNT(*) as c FROM instances WHERE user_id = ?').get(req.user.id).c;
  if (count >= (user?.max_instances || 3)) return res.status(403).json({ error: 'Limite de instâncias atingido' });
  const id = uuidv4();
  const api_token = 'wapi_' + crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO instances (id, user_id, name, api_token) VALUES (?,?,?,?)').run(id, req.user.id, name, api_token);
  const instance = db.prepare('SELECT * FROM instances WHERE id = ?').get(id);
  res.status(201).json(instance);
});

router.get('/:id', (req, res) => {
  const db = getDb();
  const inst = db.prepare('SELECT * FROM instances WHERE id = ?').get(req.params.id);
  if (!inst) return res.status(404).json({ error: 'Instância não encontrada' });
  if (req.user.role !== 'admin' && inst.user_id !== req.user.id) return res.status(403).json({ error: 'Acesso negado' });
  const sock = getSession(inst.id);
  inst.session = sock?.user ? { phone: sock.user.id.split(':')[0], name: sock.user.name, platform: 'whatsapp' } : null;
  res.json(inst);
});

router.post('/:id/connect', async (req, res) => {
  const db = getDb();
  const inst = db.prepare('SELECT * FROM instances WHERE id = ?').get(req.params.id);
  if (!inst) return res.status(404).json({ error: 'Instância não encontrada' });
  if (req.user.role !== 'admin' && inst.user_id !== req.user.id) return res.status(403).json({ error: 'Acesso negado' });
  try {
    await startSession(inst.id);
    res.json({ status: 'connecting' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/qrcode', (req, res) => {
  const db = getDb();
  const inst = db.prepare('SELECT * FROM instances WHERE id = ?').get(req.params.id);
  if (!inst) return res.status(404).json({ error: 'Instância não encontrada' });
  if (req.user.role !== 'admin' && inst.user_id !== req.user.id) return res.status(403).json({ error: 'Acesso negado' });
  const qr = getQR(inst.id);
  res.json({ qr, status: inst.status });
});

router.post('/:id/disconnect', async (req, res) => {
  const db = getDb();
  const inst = db.prepare('SELECT * FROM instances WHERE id = ?').get(req.params.id);
  if (!inst) return res.status(404).json({ error: 'Instância não encontrada' });
  if (req.user.role !== 'admin' && inst.user_id !== req.user.id) return res.status(403).json({ error: 'Acesso negado' });
  await stopSession(inst.id);
  res.json({ status: 'disconnected' });
});

router.delete('/:id', async (req, res) => {
  const db = getDb();
  const inst = db.prepare('SELECT * FROM instances WHERE id = ?').get(req.params.id);
  if (!inst) return res.status(404).json({ error: 'Instância não encontrada' });
  if (req.user.role !== 'admin' && inst.user_id !== req.user.id) return res.status(403).json({ error: 'Acesso negado' });
  await stopSession(inst.id).catch(() => {});
  db.prepare('DELETE FROM instances WHERE id = ?').run(req.params.id);
  res.json({ message: 'Instância removida' });
});

router.post('/:id/regenerate-token', (req, res) => {
  const db = getDb();
  const inst = db.prepare('SELECT * FROM instances WHERE id = ?').get(req.params.id);
  if (!inst) return res.status(404).json({ error: 'Instância não encontrada' });
  if (req.user.role !== 'admin' && inst.user_id !== req.user.id) return res.status(403).json({ error: 'Acesso negado' });
  const crypto = require('crypto');
  const newToken = 'wapi_' + crypto.randomBytes(32).toString('hex');
  db.prepare('UPDATE instances SET api_token = ? WHERE id = ?').run(newToken, inst.id);
  res.json({ api_token: newToken });
});

module.exports = router;
