const { PREFIX, decryptText, encryptText } = require('../utils/fieldEncryption');

const ADDRESS_FIELDS = [
  { collection: 'users', field: 'homeAddress' },
  { collection: 'orders', field: 'deliveryAddress' },
];

/*
 * Encrypts the addresses that were saved before the encryption was added, or
 * turns them back into plain text with undo.
 *
 * Without apply it only counts. With apply every old value goes to backup first,
 * and each new value is read back before it is saved. A record is changed only if
 * it still has the value that was read, so it is safe to run while the store is in
 * use, and running it again changes nothing.
 */
async function convertAddresses(connection, { apply = false, undo = false, backup = async () => {} } = {}) {
  const encrypted = { $regex: `^${PREFIX}` };
  const convert = undo ? decryptText : encryptText;
  const report = [];

  for (const { collection: name, field } of ADDRESS_FIELDS) {
    const collection = connection.collection(name);
    const filter = { [field]: undo ? encrypted : { $type: 'string', $not: encrypted } };
    const rows = await collection.find(filter, { projection: { [field]: 1 } }).toArray();
    const line = { collection: name, field, found: rows.length, changed: 0 };
    report.push(line);
    if (!apply || rows.length === 0) continue;

    const changes = rows.map((row) => ({ _id: row._id, from: row[field], to: convert(row[field]) }));
    if (changes.some(({ from, to }) => decryptText(to) !== decryptText(from))) {
      throw new Error(`A converted value of ${name} could not be read back; nothing was changed there`);
    }
    await backup(changes.map(({ _id, from }) => ({ collection: name, _id: String(_id), [field]: from })));

    for (const { _id, from, to } of changes) {
      const result = await collection.updateOne({ _id, [field]: from }, { $set: { [field]: to } });
      line.changed += result.modifiedCount;
    }
  }

  return report;
}

module.exports = { convertAddresses, ADDRESS_FIELDS };
