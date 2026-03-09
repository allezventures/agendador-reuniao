# WhatsApp Legal Docs Assistant

Bot de WhatsApp para escritórios de advocacia que consulta processos e precatórios diretamente de uma pasta no Google Drive, usando IA (Claude) para resumir o status.

## Como funciona

```
Cliente WhatsApp → Twilio → Webhook → Busca no Drive → Claude resume → Resposta
```

1. Cliente envia o número do processo ou nome via WhatsApp
2. Claude identifica a intenção e extrai o termo de busca
3. O sistema busca os documentos na pasta do Google Drive
4. Claude lê o documento e gera um resumo claro do status
5. A resposta é enviada de volta ao cliente no WhatsApp

## Pré-requisitos

- Node.js 18+
- Conta no [Twilio](https://www.twilio.com) com número WhatsApp ativo
- Chave de API do [Claude (Anthropic)](https://console.anthropic.com)
- [Service Account](https://console.cloud.google.com) do Google com acesso à Drive API

## Instalação

```bash
# 1. Instalar dependências
npm install

# 2. Configurar variáveis de ambiente
cp .env.example .env
# Edite o .env com suas credenciais

# 3. Rodar em desenvolvimento
npm run dev

# 4. Expor localmente via ngrok (para testes com Twilio)
npx ngrok http 3000
```

## Configuração do Google Drive

1. Acesse [Google Cloud Console](https://console.cloud.google.com)
2. Crie um projeto e ative a **Google Drive API**
3. Crie uma **Service Account** e baixe o arquivo JSON de credenciais
4. Cole o JSON no `.env` como `GOOGLE_SERVICE_ACCOUNT_JSON` (ou salve como `service-account.json`)
5. **Compartilhe a pasta** do Drive com o e-mail da Service Account (ex: `bot@projeto.iam.gserviceaccount.com`)
6. Copie o ID da pasta da URL e coloque em `GOOGLE_DRIVE_FOLDER_ID`

### Nomenclatura recomendada dos arquivos

Para melhor funcionamento da busca, nomeie os arquivos incluindo o número do processo ou nome do cliente:

```
0001234-12.2023.8.26.0100 - João Silva.pdf
Precatório 2023-00456 - Maria Santos.docx
```

## Configuração do Twilio

1. Crie uma conta em [twilio.com](https://www.twilio.com)
2. No sandbox de WhatsApp: `Messaging → Try it out → Send a WhatsApp message`
3. Configure o Webhook URL: `https://SEU_DOMINIO/webhook/whatsapp`
4. Método: `HTTP POST`

## Estrutura do projeto

```
src/
├── index.js              # Servidor Express
├── whatsapp/
│   └── handler.js        # Webhook do Twilio, orquestração do fluxo
├── drive/
│   └── client.js         # Integração com Google Drive API
├── ai/
│   └── summarizer.js     # Integração com Claude (Anthropic)
└── utils/
    └── document.js       # Extração de texto (PDF, DOCX, Google Docs)
```

## Formatos de documento suportados

| Formato | Suporte |
|---------|---------|
| PDF | ✅ |
| DOCX (Word) | ✅ |
| Google Docs | ✅ |
| TXT | ✅ |

## Exemplos de mensagens que o bot entende

- `"Qual o status do processo 0001234-12.2023?"`
- `"Sou João Silva, quero saber do meu precatório"`
- `"Processo nº 5678"`
- `"Pode me informar sobre o andamento do meu caso?"`
