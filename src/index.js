/**
 * Servidor principal — WhatsApp Legal Docs Assistant
 *
 * Inicia o servidor Express e registra as rotas do webhook.
 */

require('dotenv').config();

const express = require('express');
const { whatsappWebhookHandler, validateTwilioSignature } = require('./whatsapp/handler');

const app = express();
const PORT = process.env.PORT || 3000;

// Parse de bodies URL-encoded (formato padrão do Twilio)
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// Health check — útil para monitoramento e túneis ngrok
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Webhook do WhatsApp (Twilio)
app.post(
  '/webhook/whatsapp',
  validateTwilioSignature,
  whatsappWebhookHandler
);

// 404 para rotas desconhecidas
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.listen(PORT, () => {
  console.log(`✅ Servidor rodando na porta ${PORT}`);
  console.log(`   Webhook: POST http://localhost:${PORT}/webhook/whatsapp`);
  console.log(`   Health:  GET  http://localhost:${PORT}/health`);
});
