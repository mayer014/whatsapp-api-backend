const { getDb } = require('../database/db');

async function dispatchWebhook(instance, event, data) {
  if (!instance?.webhook_url) return;
  let events = [];
  try { events = JSON.parse(instance.webhook_events || '[]'); } catch {}
  if (events.length && !events.includes(event)) return;

  const payload = JSON.stringify({ event, instanceId: instance.id, data, timestamp: new Date().toISOString() });
  let statusCode = 0;
  let responseText = '';

  try {
    const res = await fetch(instance.webhook_url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      signal: AbortSignal.timeout(10000),
    });
    statusCode = res.status;
    responseText = await res.text().catch(() => '');
  } catch (err) {
    statusCode = 0;
    responseText = err.message;
  }

  const db = getDb();
  db.prepare('INSERT INTO webhook_logs (instance_id, event, payload, status_code, response) VALUES (?,?,?,?,?)').run(
    instance.id, event, payload, statusCode, responseText.slice(0, 2000)
  );
}

module.exports = { dispatchWebhook };
