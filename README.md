# WhatsApp API Gateway - Backend

API Gateway de WhatsApp usando Baileys para conexão direta via QR Code.

## Instalação (VPS)

```bash
git clone <seu-repo>
cd whatsapp-api-backend
npm install
cp .env.example .env
# Edite .env com suas configurações
node src/server.js
```

## Endpoints

### Auth
- `POST /api/auth/login` — Login (retorna JWT)
- `POST /api/auth/register` — Registro

### Instâncias (JWT)
- `GET /api/instances` — Listar
- `POST /api/instances` — Criar
- `POST /api/instances/:id/connect` — Conectar (gera QR)
- `GET /api/instances/:id/qrcode` — Obter QR Code
- `POST /api/instances/:id/disconnect` — Desconectar
- `DELETE /api/instances/:id` — Deletar
- `POST /api/instances/:id/regenerate-token` — Novo API token

### Mensagens (API Key via header `x-api-key`)
- `POST /api/v1/messages/send-text`
- `POST /api/v1/messages/send-image`
- `POST /api/v1/messages/send-audio`
- `POST /api/v1/messages/send-document`

### Webhooks (JWT)
- `PUT /api/webhooks/:instanceId` — Configurar
- `GET /api/webhooks/:instanceId/logs` — Logs

### Admin (JWT + role admin)
- `GET /api/admin/stats`
- `GET /api/admin/users`
- `POST /api/admin/users`
- `PUT /api/admin/users/:id`
- `DELETE /api/admin/users/:id`
- `GET /api/admin/logs`
