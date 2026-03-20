const { getDb } = require('../database/db');

function apiKeyMiddleware(req, res, next) {
  const key = req.headers['x-api-key'];
  if (!key) return res.status(401).json({ error: 'API key não fornecida' });
  const db = getDb();
  const instance = db.prepare('SELECT * FROM instances WHERE api_token = ? AND is_active = 1').get(key);
  if (!instance) return res.status(401).json({ error: 'API key inválida' });
  req.instance = instance;
  next();
}

module.exports = { apiKeyMiddleware };
