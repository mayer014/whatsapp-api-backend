const express = require('express');
const { apiKeyMiddleware } = require('../middleware/apiKey');
const { getSession } = require('../services/sessionManager');
const { getDb } = require('../database/db');
const router = express.Router();

router.use(apiKeyMiddleware);

function logRequest(req, statusCode, responseBody) {
  const db = getDb();
  db.prepare('INSERT INTO request_logs (instance_id, user_id, method, endpoint, status_code, request_body, response_body, ip_address) VALUES (?,?,?,?,?,?,?,?)').run(
    req.instance.id, req.instance.user_id, req.method, req.originalUrl, statusCode,
    JSON.stringify(req.body || {}).slice(0, 5000), JSON.stringify(responseBody).slice(0, 5000),
    req.ip
  );
}

router.post('/send-text', async (req, res) => {
  const { phone, message } = req.body;
  if (!phone || !message) return res.status(400).json({ error: 'phone e message obrigatórios' });
  const sock = getSession(req.instance.id);
  if (!sock) { const r = { error: 'Instância não conectada' }; logRequest(req, 400, r); return res.status(400).json(r); }
  try {
    const jid = phone.includes('@') ? phone : phone + '@s.whatsapp.net';
    const sent = await sock.sendMessage(jid, { text: message });
    const r = { success: true, messageId: sent.key.id };
    logRequest(req, 200, r);
    res.json(r);
  } catch (err) {
    const r = { error: err.message }; logRequest(req, 500, r); res.status(500).json(r);
  }
});

router.post('/send-image', async (req, res) => {
  const { phone, imageUrl, caption } = req.body;
  if (!phone || !imageUrl) return res.status(400).json({ error: 'phone e imageUrl obrigatórios' });
  const sock = getSession(req.instance.id);
  if (!sock) return res.status(400).json({ error: 'Instância não conectada' });
  try {
    const jid = phone.includes('@') ? phone : phone + '@s.whatsapp.net';
    const sent = await sock.sendMessage(jid, { image: { url: imageUrl }, caption: caption || '' });
    const r = { success: true, messageId: sent.key.id };
    logRequest(req, 200, r);
    res.json(r);
  } catch (err) {
    const r = { error: err.message }; logRequest(req, 500, r); res.status(500).json(r);
  }
});

router.post('/send-audio', async (req, res) => {
  const { phone, audioUrl } = req.body;
  if (!phone || !audioUrl) return res.status(400).json({ error: 'phone e audioUrl obrigatórios' });
  const sock = getSession(req.instance.id);
  if (!sock) return res.status(400).json({ error: 'Instância não conectada' });
  try {
    const jid = phone.includes('@') ? phone : phone + '@s.whatsapp.net';
    const sent = await sock.sendMessage(jid, { audio: { url: audioUrl }, mimetype: 'audio/mpeg', ptt: true });
    const r = { success: true, messageId: sent.key.id };
    logRequest(req, 200, r);
    res.json(r);
  } catch (err) {
    const r = { error: err.message }; logRequest(req, 500, r); res.status(500).json(r);
  }
});

router.post('/send-document', async (req, res) => {
  const { phone, documentUrl, filename } = req.body;
  if (!phone || !documentUrl) return res.status(400).json({ error: 'phone e documentUrl obrigatórios' });
  const sock = getSession(req.instance.id);
  if (!sock) return res.status(400).json({ error: 'Instância não conectada' });
  try {
    const jid = phone.includes('@') ? phone : phone + '@s.whatsapp.net';
    const sent = await sock.sendMessage(jid, { document: { url: documentUrl }, fileName: filename || 'file', mimetype: 'application/octet-stream' });
    const r = { success: true, messageId: sent.key.id };
    logRequest(req, 200, r);
    res.json(r);
  } catch (err) {
    const r = { error: err.message }; logRequest(req, 500, r); res.status(500).json(r);
  }
});

module.exports = router;
