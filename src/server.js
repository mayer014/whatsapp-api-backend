const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase, getDb } = require('./database/db');
const bcrypt = require('bcryptjs');

const authRoutes = require('./routes/auth');
const instanceRoutes = require('./routes/instances');
const messageRoutes = require('./routes/messages');
const webhookRoutes = require('./routes/webhooks');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3100;
const JWT_SECRET = process.env.JWT_SECRET || 'change-me-in-production';
app.get('/', (req, res) => {
  res.send('API ONLINE 🚀');
});

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Init DB and create admin
initDatabase();
const db = getDb();
const adminEmail = process.env.ADMIN_EMAIL || 'admin@admin.com';
const adminPass = process.env.ADMIN_PASSWORD || 'admin123';
const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(adminEmail);
if (!existing) {
  const hash = bcrypt.hashSync(adminPass, 10);
  const { v4: uuidv4 } = require('uuid');
  db.prepare('INSERT INTO users (id, email, password, name, role, is_active, max_instances) VALUES (?,?,?,?,?,?,?)').run(
    uuidv4(), adminEmail, hash, 'Administrador', 'admin', 1, 100
  );
  console.log(`Admin criado: ${adminEmail}`);
}

app.use('/api/auth', authRoutes);
app.use('/api/instances', instanceRoutes);
app.use('/api/v1/messages', messageRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/admin', adminRoutes);

app.get('/', (req, res) => {
  res.send('API ONLINE 🚀');
});
app.get('/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

app.listen(PORT, () => console.log(`WhatsApp API Gateway rodando na porta ${PORT}`));

module.exports = { app, JWT_SECRET };

res.send('FUNCIONOU AGORA 🔥🔥🔥');
