const express = require('express');
const { getDb } = require('../database/db');
const { authMiddleware } = require('../middleware/auth');
const router = express.Router();

router.use(authMiddleware);

router.put('/:instanceId', (req, res) => {
  const { url, events } = req.body;
  const db = getDb();
  const inst = db.prepare('SELECT * FROM instances WHERE id = ?').get(req.params.instanceId);
  if (!inst) return res.status(404).json({ error: 'Instância não encontrada' });
  if (req.user.role !== 'admin' && inst.user_id !== req.user.id) return res.status(403).json({ error: 'Acesso negado' });
  db.prepare('UPDATE instances SET webhook_url = ?, webhook_events = ? WHERE id = ?').run(url || '', JSON.stringify(events || []), inst.id);
  res.json({ success: true });
});

router.get('/:instanceId/logs', (req, res) => {
  const db = getDb();
  const inst = db.prepare('SELECT * FROM instances WHERE id = ?').get(req.params.instanceId);
  if (!inst) return res.status(404).json({ error: 'Instância não encontrada' });
  if (req.user.role !== 'admin' && inst.user_id !== req.user.id) return res.status(403).json({ error: 'Acesso negado' });
  const logs = db.prepare('SELECT * FROM webhook_logs WHERE instance_id = ? ORDER BY created_at DESC LIMIT 100').all(inst.id);
  res.json(logs);
});

module.exports = router;
