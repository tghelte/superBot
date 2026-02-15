'use strict';

const seen = new Set();
const TTL = 60_000;

function isDuplicate(id) {
  if (seen.has(id)) return true;

  seen.add(id);
  setTimeout(() => seen.delete(id), TTL);

  return false;
}

module.exports = { isDuplicate };