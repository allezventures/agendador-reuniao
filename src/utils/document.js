/**
 * Utilitário de parsing de documentos
 *
 * Extrai texto de PDF, DOCX e texto puro.
 */

const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

const MAX_CHARS = 60_000; // Limite para não estourar o contexto do Claude

/**
 * Extrai texto de um buffer conforme o MIME type.
 *
 * @param {Buffer} buffer
 * @param {string} mimeType
 * @param {string} fileName - Usado como fallback para detectar tipo
 * @returns {Promise<string>}
 */
async function parseDocument(buffer, mimeType, fileName = '') {
  const mime = mimeType || '';
  const ext = fileName.split('.').pop().toLowerCase();

  try {
    if (mime === 'application/pdf' || ext === 'pdf') {
      const data = await pdfParse(buffer);
      return truncate(data.text);
    }

    if (
      mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      ext === 'docx'
    ) {
      const result = await mammoth.extractRawText({ buffer });
      return truncate(result.value);
    }

    // Google Docs exportado como text/plain ou arquivos .txt
    if (mime.startsWith('text/') || ext === 'txt') {
      return truncate(buffer.toString('utf-8'));
    }

    return `[Formato não suportado: ${mime || ext}]`;
  } catch (err) {
    console.error(`Erro ao extrair texto de "${fileName}":`, err.message);
    return `[Erro ao ler o documento: ${err.message}]`;
  }
}

function truncate(text) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= MAX_CHARS) return clean;
  return clean.slice(0, MAX_CHARS) + '\n\n[...documento truncado...]';
}

module.exports = { parseDocument };
