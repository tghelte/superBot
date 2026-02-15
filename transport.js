'use strict';

const qrcode = require('qrcode-terminal');
const {
  default: makeWASocket,
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
} = require('@whiskeysockets/baileys');

const { normalizeMessage } = require('./normalizer');

const groupCache = new Map();

async function initTransport({ logger, setState, onMessage, setSocket }) {
  logger.info('Transport init started');

  const { state, saveCreds } = await useMultiFileAuthState('./wa-auth');
  const { version } = await fetchLatestBaileysVersion();

const silentLogger = {
  info: () => {},
  warn: () => {},
  error: () => {},
  debug: () => {},
  trace: () => {},
  child: () => silentLogger,
};

const socket = makeWASocket({
  version,
  auth: state,
  printQRInTerminal: false,
  retryRequestDelayMs: 0,
  logger: silentLogger,
});

  if (typeof setSocket === 'function') {
    setSocket(socket);
  }

  socket.ev.on('creds.update', saveCreds);

  socket.ev.on('connection.update', async update => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      logger.info('QR received');
      qrcode.generate(qr, { small: true });
    }

    if (connection === 'connecting') {
      setState('connecting');
      return;
    }

    if (connection === 'open') {
      setState('connected');
      logger.info('WhatsApp connected');

      const groups = await socket.groupFetchAllParticipating();
      groupCache.clear();

      for (const [id, group] of Object.entries(groups)) {
        groupCache.set(id, group.subject);
      }

      logger.info('Group cache loaded', {
        count: groupCache.size,
      });
      return;
    }

    if (connection === 'close') {
      setState('disconnected');

      const reason =
        lastDisconnect?.error?.output?.statusCode || 'unknown';

      logger.warn('WhatsApp disconnected', { reason });

      if (reason !== DisconnectReason.loggedOut) {
        setState('reconnecting');
        initTransport({ logger, setState, onMessage, setSocket });
      }
    }
  });

  socket.ev.on('messages.upsert', async event => {
    if (event.type !== 'notify') return;

    for (const msg of event.messages) {
      try {
        const chatId = msg.key?.remoteJid;
        let chatName = groupCache.get(chatId) || null;

        if (!chatName && chatId?.endsWith('@g.us')) {
          const meta = await socket.groupMetadata(chatId);
          chatName = meta.subject;
          groupCache.set(chatId, chatName);
        }

        const normalized = normalizeMessage(msg, { chatName });
        if (!normalized) continue;

        onMessage(normalized);
      } catch {
        continue;
      }
    }
  });
}

module.exports = { initTransport };

