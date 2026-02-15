'use strict';

const { initTransport } = require('./transport');
const { createRouter } = require('./router');

// ===== runtime config =====
const runtimeConfig = {
  mode: process.env.NODE_ENV || 'dev',
  dryRun: process.argv.includes('--dry-run'),
  debug: process.argv.includes('--debug'),
  startedAt: Date.now(),
};

// ===== logger =====
const logger = {
  info(message, meta = {}) {
    console.log(`[INFO] ${new Date().toISOString()} · ${message}`, meta);
  },
  warn(message, meta = {}) {
    console.warn(`[WARN] ${new Date().toISOString()} · ${message}`, meta);
  },
  error(message, meta = {}) {
    console.error(`[ERROR] ${new Date().toISOString()} · ${message}`, meta);
  },
};

// ===== router =====
const router = createRouter({ logger });

// ===== startup =====
logger.info('Bot starting', runtimeConfig);

// ===== core state =====
const CORE_STATE = {
  STARTING: 'starting',
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
  RECONNECTING: 'reconnecting',
  SHUTDOWN: 'shutdown',
};

let currentState = CORE_STATE.STARTING;

function setState(next, meta = {}) {
  if (currentState === next) return;
  logger.info(`CORE state: ${currentState} → ${next}`, meta);
  currentState = next;
}

// ===== shutdown =====
let isShuttingDown = false;

function shutdown(reason) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  setState(CORE_STATE.SHUTDOWN, { reason });
  logger.warn('Shutdown initiated', { reason });

  setTimeout(() => process.exit(0), 300);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', err => shutdown(err.message));
process.on('unhandledRejection', err => shutdown(err));

// ===== message entry point =====
function onMessage(message) {
  router.handleMessage(message);
}

// ===== ROUTES =====
const { SOURCE_CHATS, TARGET_GROUP, KEYWORDS, MODE } = require('./config');
const { isDuplicate } = require('./dedupe');

router.addRoute({
  name: 'DEBUG chat id logger',
  match: () => true,
  handle: msg => {
    console.log('--- CHAT DEBUG ---');
    console.log('chatId:', msg.chatId);
    console.log('chatName:', msg.chatName);
    console.log('isGroup:', msg.isGroup);
    console.log('text:', msg.text);
    console.log('------------------');
  },
});

router.addRoute({
  name: 'Keyword forwarder',

  match: msg => {
    if (!msg.text) return false;
    if (!SOURCE_CHATS.includes(msg.chatId)) return false;

    return KEYWORDS.some(k =>
      typeof k === 'string'
        ? msg.text.toLowerCase().includes(k.toLowerCase())
        : k.test(msg.text)
    );
  },

  handle: async msg => {
    if (isDuplicate(msg.id)) return;

    const sock = global.__waSocket;
    if (!sock) return;

    if (MODE.FORWARD) {
      await sock.sendMessage(TARGET_GROUP, {
        forward: msg.raw,
      });
      return;
    }

    const header = msg.chatName
      ? `📨 ${msg.chatName}`
      : '📨 Повідомлення';

    const body = `${header}\n\n${msg.text}`;

    await sock.sendMessage(TARGET_GROUP, { text: body });
  },
});

// ===== transport =====
initTransport({
  logger,
  setState,
  onMessage,
  setSocket: s => (global.__waSocket = s),
})

