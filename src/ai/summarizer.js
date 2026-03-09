/**
 * Módulo de IA — Resumo de Processos Jurídicos
 *
 * Usa o Claude (Anthropic) para:
 *  1. Identificar se a mensagem do cliente é uma consulta processual
 *  2. Extrair o identificador do processo (número ou nome do cliente)
 *  3. Resumir o status do processo a partir do texto do documento
 */

const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const MODEL = 'claude-sonnet-4-6';

const SYSTEM_PROMPT = `Você é o assistente jurídico virtual do escritório de advocacia.
Você tem acesso aos documentos de processos e precatórios dos clientes.
Responda sempre em português, de forma clara, objetiva e profissional.
Nunca invente informações que não estejam nos documentos fornecidos.
Se não encontrar a informação solicitada, diga isso claramente ao cliente.
Não forneça aconselhamento jurídico — apenas informe sobre o status do processo.`;

/**
 * Analisa a mensagem do cliente e extrai o identificador do processo.
 * Retorna null se a mensagem não for uma consulta processual.
 *
 * @param {string} message - Mensagem enviada pelo cliente no WhatsApp
 * @returns {Promise<{type: 'processo'|'precatorio'|'cliente', query: string}|null>}
 */
async function extractSearchQuery(message) {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 256,
    system: `Você é um extrator de informações jurídicas. Analise mensagens de clientes e extraia identificadores de processos.
Responda APENAS com JSON válido no formato:
{"type": "processo"|"precatorio"|"cliente"|"outro", "query": "termo de busca ou null"}

Exemplos:
- "qual o status do processo 0012345-67.2022?" → {"type":"processo","query":"0012345-67.2022"}
- "quero saber do meu precatório" → {"type":"precatorio","query":null}
- "sou João Silva, quero informações do meu caso" → {"type":"cliente","query":"João Silva"}
- "olá, bom dia" → {"type":"outro","query":null}`,
    messages: [{ role: 'user', content: message }],
  });

  try {
    const text = response.content[0].text.trim();
    return JSON.parse(text);
  } catch {
    return { type: 'outro', query: null };
  }
}

/**
 * Gera um resumo do status do processo a partir do conteúdo do documento.
 *
 * @param {string} documentContent - Texto extraído do documento
 * @param {string} fileName - Nome do arquivo (para contexto)
 * @param {string} originalQuestion - Pergunta original do cliente
 * @returns {Promise<string>} Resumo formatado para envio via WhatsApp
 */
async function summarizeProcess(documentContent, fileName, originalQuestion) {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: `O cliente perguntou: "${originalQuestion}"

Abaixo está o conteúdo do documento "${fileName}":

---
${documentContent}
---

Por favor, resuma o status atual deste processo/precatório de forma clara e objetiva para o cliente.
Inclua:
- Número do processo (se disponível)
- Última movimentação registrada
- Situação atual
- Próximos passos (se houver)

Mantenha a resposta em até 5 parágrafos curtos, adequada para leitura no WhatsApp.`,
      },
    ],
  });

  return response.content[0].text.trim();
}

/**
 * Gera resposta para quando nenhum documento é encontrado.
 *
 * @param {string} query - Termo buscado
 * @param {string} originalQuestion - Pergunta original do cliente
 * @returns {Promise<string>}
 */
async function respondNotFound(query, originalQuestion) {
  const queryInfo = query ? `"${query}"` : 'o processo solicitado';

  return (
    `Olá! Infelizmente não encontrei documentos relacionados a ${queryInfo} em nossa base.\n\n` +
    `Por favor, entre em contato diretamente com o escritório pelo número ` +
    `${process.env.OFFICE_PHONE || '(XX) XXXX-XXXX'} para obter informações atualizadas.\n\n` +
    `Você também pode informar o número completo do processo para uma busca mais precisa.`
  );
}

/**
 * Gera resposta para mensagens que não são consultas processuais.
 *
 * @param {string} message - Mensagem original do cliente
 * @returns {Promise<string>}
 */
async function respondGeneral(message) {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 512,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: `O cliente enviou esta mensagem: "${message}"

Responda de forma amigável e informe que este canal é destinado a consultas sobre processos e precatórios.
Oriente o cliente sobre como consultar seu processo (ex: enviando o número do processo ou nome completo).`,
      },
    ],
  });

  return response.content[0].text.trim();
}

module.exports = {
  extractSearchQuery,
  summarizeProcess,
  respondNotFound,
  respondGeneral,
};
