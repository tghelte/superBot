'use strict';

/**
 * NormalizedMessage
 * @property {string} id
 * @property {string} chatId
 * @property {string} chatName
 * @property {boolean} isGroup
 * @property {string|null} from
 * @property {'text'|'image'|'video'|'document'|'unknown'} type
 * @property {string|null} text
 * @property {number} timestamp
 * @property {Object} raw
 */

function normalizeMessage(msg, { chatName = null } = {}) {
  if (!msg || !msg.key || !msg.message) return null;

  // ===службові/системні повідомлення===
  if (msg.message.protocolMessage) return null;
  if (msg.key.remoteJid === 'status@broadcast') return null;
  if (msg.key.fromMe) return null;
  if (msg.messageStubType) return null;

  const chatId = msg.key.remoteJid;
  const isGroup = chatId.endsWith('@g.us');

  const from = isGroup
    ? msg.key.participant || null
    : chatId;

  let type = 'unknown';
  let text = null;

  if (msg.message.conversation) {
    type = 'text';
    text = msg.message.conversation;
  }

  if (msg.message.extendedTextMessage?.text) {
    type = 'text';
    text = msg.message.extendedTextMessage.text;
  }

  if (msg.message.imageMessage) {
    type = 'image';
    text = msg.message.imageMessage.caption || null;
  }

  if (msg.message.videoMessage) {
    type = 'video';
    text = msg.message.videoMessage.caption || null;
  }

  if (msg.message.documentMessage) {
    type = 'document';
    text = msg.message.documentMessage.fileName || null;
  }

  return {
    id: msg.key.id,
    chatId,
    chatName,
    isGroup,
    from,
    type,
    text,
    timestamp: Number(msg.messageTimestamp) * 1000,
    raw: msg,
  };
}

module.exports = {
  normalizeMessage,
};

