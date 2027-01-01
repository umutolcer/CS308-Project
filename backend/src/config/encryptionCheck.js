const { PREFIX, decryptText } = require('../utils/fieldEncryption');

// The database is shared. A backend with a different key could not read the stored
// addresses and would save new ones nobody else can read, so it must not start.
async function checkEncryptionKey(connection) {
  const user = await connection
    .collection('users')
    .findOne({ homeAddress: { $regex: `^${PREFIX}` } }, { projection: { homeAddress: 1 } });
  if (!user) return;

  try {
    decryptText(user.homeAddress);
  } catch {
    throw new Error('DATA_ENCRYPTION_KEY is not the key of this database. Ask the team for the shared key.');
  }
}

module.exports = checkEncryptionKey;
