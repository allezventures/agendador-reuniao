/**
 * WhatsApp Handler — Twilio
 *
 * Recebe mensagens via webhook do Twilio (WhatsApp Business Sandbox ou número real),
 * orquestra a busca no Drive e a geração de resposta com Claude,
 * e devolve a resposta ao cliente via TwiML ou API REST do Twilio.
 *
 * Endpoint esperado: POST /webhook/whatsapp
 */

const twilio = require('twilio');
const { searchFiles, downloadFileContent, listFiles } = require('../drive/client');
const {
  extractSearchQuery,
  summarizeProcess,
  respondNotFound,
  respondGeneral,
} = require('../ai/summarizer');

// Cache simples em memória para evitar re-processar documentos durante a sessão
// (TTL de 10 minutos por processo)
const documentCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;

/**
 * Middleware principal do webhook do WhatsApp.
 * Compatível com Express.
 */
async function whatsappWebhookHandler(req, res) {
  const twiml = new twilio.twiml.MessagingResponse();

  try {
    const incomingMsg = (req.body.Body || '').trim();
    const from = req.body.From || '';

    if (!incomingMsg) {
      twiml.message('Olá! Envie o número do seu processo ou seu nome completo para consultar o status.');
      return res.type('text/xml').send(twiml.toString());
    }

    console.log(`[WhatsApp] Mensagem de ${from}: "${incomingMsg}"`);

    // 1. Classifica a mensagem e extrai o termo de busca
    const intent = await extractSearchQuery(incomingMsg);
    console.log('[Intent]', intent);

    if (intent.type === 'outro' || !intent.query) {
      const reply = await respondGeneral(incomingMsg);
      twiml.message(reply);
      return res.type('text/xml').send(twiml.toString());
    }

    // 2. Busca arquivos no Drive
    let files = await searchFiles(intent.query);

    // Fallback: se não achou nada com o termo exato, lista tudo e filtra localmente
    if (files.length === 0) {
      console.log('[Drive] Busca direta sem resultados, tentando fallback...');
      const allFiles = await listFiles();
      const queryLower = intent.query.toLowerCase();
      files = allFiles.filter((f) => f.name.toLowerCase().includes(queryLower));
    }

    if (files.length === 0) {
      const reply = await respondNotFound(intent.query, incomingMsg);
      twiml.message(reply);
      return res.type('text/xml').send(twiml.toString());
    }

    // 3. Usa o primeiro arquivo mais relevante
    const file = files[0];
    console.log(`[Drive] Arquivo encontrado: "${file.name}" (${file.mimeType})`);

    // 4. Verifica cache
    let content;
    const cacheKey = file.id;
    const cached = documentCache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      content = cached.content;
      console.log('[Cache] Conteúdo obtido do cache');
    } else {
      content = await downloadFileContent(file);
      documentCache.set(cacheKey, { content, timestamp: Date.now() });
      console.log(`[Drive] Conteúdo extraído: ${content.length} caracteres`);
    }

    // 5. Gera o resumo com Claude
    const summary = await summarizeProcess(content, file.name, incomingMsg);

    // Se múltiplos arquivos encontrados, avisa o cliente
    let reply = summary;
    if (files.length > 1) {
      const extras = files
        .slice(1, 4)
        .map((f) => `• ${f.name}`)
        .join('\n');
      reply += `\n\n_Outros documentos encontrados:_\n${extras}`;
    }

    twiml.message(reply);
    res.type('text/xml').send(twiml.toString());
  } catch (err) {
    console.error('[Webhook] Erro:', err);
    twiml.message(
      'Ocorreu um erro ao processar sua solicitação. Por favor, tente novamente em alguns instantes.'
    );
    res.type('text/xml').send(twiml.toString());
  }
}

/**
 * Valida a assinatura da requisição do Twilio para evitar chamadas não autorizadas.
 * Usar como middleware antes do handler principal.
 */
function validateTwilioSignature(req, res, next) {
  const authToken = process.env.TWILIO_AUTH_TOKEN;

  // Em desenvolvimento, pula a validação se não houver token configurado
  if (!authToken || process.env.NODE_ENV !== 'production') {
    return next();
  }

  const twilioSignature = req.headers['x-twilio-signature'];
  const url = `${process.env.BASE_URL}/webhook/whatsapp`;

  const isValid = twilio.validateRequest(authToken, twilioSignature, url, req.body);

  if (!isValid) {
    console.warn('[Security] Assinatura Twilio inválida — requisição rejeitada');
    return res.status(403).json({ error: 'Forbidden' });
  }

  next();
}

module.exports = { whatsappWebhookHandler, validateTwilioSignature };
