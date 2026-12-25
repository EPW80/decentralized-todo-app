const crypto = require("crypto");

const NONCE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_NONCE_ENTRIES = 10000;

// Map<lowercaseAddress, { nonce: string, message: string, expiresAt: number }>
const nonces = new Map();

function purgeExpired(now = Date.now()) {
  for (const [key, entry] of nonces.entries()) {
    if (entry.expiresAt <= now) {
      nonces.delete(key);
    }
  }
}

/**
 * Issue a cryptographically random, single-use login nonce for an address.
 */
function issueNonce(address) {
  const now = Date.now();
  purgeExpired(now);

  if (nonces.size >= MAX_NONCE_ENTRIES) {
    const oldestKey = nonces.keys().next().value;
    if (oldestKey !== undefined) {
      nonces.delete(oldestKey);
    }
  }

  const nonce = crypto.randomBytes(16).toString("hex");
  const message = `Sign this message to authenticate with the Todo App.\n\nAddress: ${address}\nNonce: ${nonce}\nTimestamp: ${now}`;

  nonces.set(address.toLowerCase(), {
    nonce,
    message,
    expiresAt: now + NONCE_TTL_MS,
  });

  return {
    nonce,
    timestamp: now,
    message,
  };
}

/**
 * Validate and consume a previously issued nonce message for an address.
 * Returns true only if a non-expired matching nonce existed and was consumed.
 */
function consumeNonce(address, message) {
  const now = Date.now();
  const key = address.toLowerCase();
  const entry = nonces.get(key);

  if (!entry) {
    return false;
  }

  if (entry.expiresAt <= now) {
    nonces.delete(key);
    return false;
  }

  if (entry.message !== message) {
    return false;
  }

  nonces.delete(key);
  return true;
}

function clearNonces() {
  nonces.clear();
}

module.exports = {
  issueNonce,
  consumeNonce,
  clearNonces,
  NONCE_TTL_MS,
};
