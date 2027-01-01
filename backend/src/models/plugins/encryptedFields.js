const { decryptText, encryptText, isEncrypted } = require('../../utils/fieldEncryption');

// True only for a value this app encrypted itself: a typed text that just looks
// encrypted fails the check of its tag, so it is encrypted like any other text
function isOwnCiphertext(value) {
  if (!isEncrypted(value)) return false;
  try {
    decryptText(value);
    return true;
  } catch {
    return false;
  }
}

function encryptValue(value) {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  // An empty text stays empty, so "required" still rejects it
  if (!text || isOwnCiphertext(text)) return text;
  return encryptText(text);
}

/*
 * Mongoose plugin: the given text fields are encrypted in the database and plain
 * everywhere in the code.
 *
 *   schema.plugin(encryptedFields, { fields: ['homeAddress'] });
 *
 * Works for create, save, $set updates, normal documents, JSON answers and
 * .lean() queries. It does NOT work for aggregate(), cursors and Model.collection:
 * those give the encrypted text. It is also not possible to search by these fields.
 */
function encryptedFields(schema, { fields }) {
  for (const field of fields) {
    schema.path(field).set(encryptValue).get(decryptText);
  }

  // Getters run in res.json(document) only when this is on
  for (const option of ['toJSON', 'toObject']) {
    schema.set(option, { ...schema.get(option), getters: true, virtuals: false });
  }

  // Lean results are plain objects without getters
  schema.post(['find', 'findOne', 'findOneAndUpdate'], function decryptLean(result) {
    if (!result || !this.mongooseOptions().lean) return;
    for (const row of Array.isArray(result) ? result : [result]) {
      for (const field of fields) {
        if (row && row[field] !== undefined) row[field] = decryptText(row[field]);
      }
    }
  });
}

module.exports = encryptedFields;
