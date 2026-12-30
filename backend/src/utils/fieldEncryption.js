const crypto = require('crypto');

/*
 * Encrypts personal texts (home and delivery addresses) before they are stored.
 *
 * AES-256-GCM with the key DATA_ENCRYPTION_KEY from .env (32 bytes in base64).
 * A stored value is "enc:v1:" + base64(iv + tag + encrypted text). The iv is
 * random, so the same address never looks the same twice, and the tag makes a
 * changed value or a wrong key fail instead of giving a wrong address.
 *
 * The database is shared, so everyone needs the same key.
 */
const PREFIX = 'enc:v1:';
const IV_BYTES = 12;
const TAG_BYTES = 16;

function requireEncryptionKey(env = process.env) {
  const text = (env.DATA_ENCRYPTION_KEY || '').trim();
  if (!text) {
    throw new Error('DATA_ENCRYPTION_KEY is not set. Add the shared key of the team to backend/.env.');
  }
  const key = Buffer.from(text, 'base64');
  // Buffer.from skips characters that are not base64, so compare it with the original
  if (key.length !== 32 || key.toString('base64') !== text) {
    throw new Error('DATA_ENCRYPTION_KEY must be 32 bytes in base64. Copy the whole key, with the = at the end.');
  }
  return key;
}

const isEncrypted = (value) => typeof value === 'string' && value.startsWith(PREFIX);

function encryptText(text) {
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', requireEncryptionKey(), iv);
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
}

// Values saved before the encryption was added are plain text and come back unchanged
function decryptText(value) {
  if (!isEncrypted(value)) return value;

  const key = requireEncryptionKey();
  try {
    const bytes = Buffer.from(value.slice(PREFIX.length), 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, bytes.subarray(0, IV_BYTES), {
      authTagLength: TAG_BYTES,
    });
    decipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    return Buffer.concat([decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString('utf8');
  } catch {
    throw new Error('Could not decrypt a stored value: wrong DATA_ENCRYPTION_KEY or changed data');
  }
}

module.exports = { PREFIX, requireEncryptionKey, isEncrypted, encryptText, decryptText };
