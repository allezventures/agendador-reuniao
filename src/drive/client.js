/**
 * Google Drive Client
 *
 * Autentica via Service Account e expõe funções para:
 *  - listar arquivos de uma pasta compartilhada
 *  - buscar arquivos por número de processo / nome do cliente
 *  - baixar o conteúdo de arquivos (PDF, DOCX, Google Docs)
 */

const { google } = require('googleapis');
const { parseDocument } = require('../utils/document');

const SCOPES = [
  'https://www.googleapis.com/auth/drive.readonly',
];

function buildAuth() {
  const credentials = process.env.GOOGLE_SERVICE_ACCOUNT_JSON
    ? JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON)
    : require('../../service-account.json');

  return new google.auth.GoogleAuth({
    credentials,
    scopes: SCOPES,
  });
}

function getDriveClient() {
  return google.drive({ version: 'v3', auth: buildAuth() });
}

/**
 * Lista todos os arquivos dentro da pasta raiz configurada.
 * Retorna array de { id, name, mimeType }.
 */
async function listFiles() {
  const drive = getDriveClient();
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;

  const res = await drive.files.list({
    q: `'${folderId}' in parents and trashed = false`,
    fields: 'files(id, name, mimeType)',
    pageSize: 500,
  });

  return res.data.files || [];
}

/**
 * Busca arquivos cujo nome contenha o termo informado.
 * Aceita número de processo ou nome de cliente.
 *
 * @param {string} query - Termo de busca (ex: "0001234-12.2023", "João Silva")
 * @returns {Array<{id, name, mimeType}>}
 */
async function searchFiles(query) {
  const drive = getDriveClient();
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;

  // Normaliza o termo de busca para melhorar o match
  const sanitized = query.replace(/['"\\]/g, '').trim();

  const res = await drive.files.list({
    q: `'${folderId}' in parents and trashed = false and name contains '${sanitized}'`,
    fields: 'files(id, name, mimeType)',
    pageSize: 20,
  });

  return res.data.files || [];
}

/**
 * Baixa o conteúdo de um arquivo e retorna como texto.
 * Suporta: PDF, DOCX, Google Docs (exportado como texto), TXT.
 *
 * @param {{ id: string, name: string, mimeType: string }} file
 * @returns {string} Texto extraído do documento
 */
async function downloadFileContent(file) {
  const drive = getDriveClient();

  let buffer;

  if (file.mimeType === 'application/vnd.google-apps.document') {
    // Google Doc — exportar como texto simples
    const res = await drive.files.export(
      { fileId: file.id, mimeType: 'text/plain' },
      { responseType: 'arraybuffer' }
    );
    buffer = Buffer.from(res.data);
  } else {
    // Arquivo binário (PDF, DOCX, TXT...)
    const res = await drive.files.get(
      { fileId: file.id, alt: 'media' },
      { responseType: 'arraybuffer' }
    );
    buffer = Buffer.from(res.data);
  }

  return parseDocument(buffer, file.mimeType, file.name);
}

module.exports = { listFiles, searchFiles, downloadFileContent };
