const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const path = require('path');
const fs = require('fs');
const { getDb } = require('../database/db');
const { dispatchWebhook } = require('./webhookService');
const QRCode = require('qrcode');

const sessions = new Map();
const qrCodes = new Map();
const sessionsDir = path.join(__dirname, '..', '..', 'sessions');
if (!fs.existsSync(sessionsDir)) fs.mkdirSync(sessionsDir, { recursive: true });

async function startSession(instanceId) {
  if (sessions.has(instanceId)) return;

  const authDir = path.join(sessionsDir, instanceId);
  const { state, saveCreds } = await useMultiFileAuthState(authDir);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    printQRInTerminal: false,
    logger: pino({ level: 'silent' }),
    browser: ['WhatsApp API Gateway', 'Chrome', '22.0'],
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;
    const db = getDb();

    if (qr) {
      const qrDataUrl = await QRCode.toDataURL(qr);
      qrCodes.set(instanceId, qrDataUrl);
      db.prepare('UPDATE instances SET status = ? WHERE id = ?').run('waiting_qr', instanceId);
    }

    if (connection === 'open') {
      qrCodes.delete(instanceId);
      const phone = sock.user?.id?.split(':')[0] || '';
      db.prepare('UPDATE instances SET status = ?, phone = ? WHERE id = ?').run('connected', phone, instanceId);
      const inst = db.prepare('SELECT * FROM instances WHERE id = ?').get(instanceId);
      dispatchWebhook(inst, 'connection', { status: 'connected', phone });
    }

    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      sessions.delete(instanceId);
      if (code !== DisconnectReason.loggedOut) {
        db.prepare('UPDATE instances SET status = ? WHERE id = ?').run('reconnecting', instanceId);
        setTimeout(() => startSession(instanceId), 5000);
      } else {
        db.prepare('UPDATE instances SET status = ?, phone = ? WHERE id = ?').run('disconnected', '', instanceId);
        if (fs.existsSync(authDir)) fs.rmSync(authDir, { recursive: true });
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    const db = getDb();
    const inst = db.prepare('SELECT * FROM instances WHERE id = ?').get(instanceId);
    for (const msg of messages) {
      if (msg.key.fromMe) continue;
      dispatchWebhook(inst, 'messages', {
        from: msg.key.remoteJid,
        pushName: msg.pushName,
        message: msg.message,
        messageId: msg.key.id,
        timestamp: msg.messageTimestamp,
      });
    }
  });

  sessions.set(instanceId, sock);
}

function getSession(instanceId) { return sessions.get(instanceId); }
function getQR(instanceId) { return qrCodes.get(instanceId) || null; }

async function stopSession(instanceId) {
  const sock = sessions.get(instanceId);
  if (sock) {
    await sock.logout().catch(() => {});
    sessions.delete(instanceId);
    qrCodes.delete(instanceId);
  }
  const db = getDb();
  db.prepare('UPDATE instances SET status = ?, phone = ? WHERE id = ?').run('disconnected', '', instanceId);
}

module.exports = { startSession, getSession, getQR, stopSession };
