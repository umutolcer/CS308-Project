// Load local credentials without printing dotenv's startup message in tests.
require('dotenv').config({ quiet: true });

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const { convertAddresses } = require('../src/services/addressEncryption');

/*
 * npm run encrypt:addresses                      counts the plain addresses, changes nothing
 * npm run encrypt:addresses -- --apply           encrypts them
 * npm run encrypt:addresses -- --undo            counts the encrypted addresses
 * npm run encrypt:addresses -- --undo --apply    turns them back into plain text
 */
const FLAGS = ['--apply', '--undo'];

// The backup holds the old addresses. Git ignores it (*.local.txt); delete it
// once the converted addresses were checked.
const backupFile = () =>
  path.join(__dirname, '..', `address-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.local.txt`);

async function main(args = process.argv.slice(2)) {
  const unknown = args.filter((arg) => !FLAGS.includes(arg));
  if (unknown.length) {
    console.error(`Unknown option: ${unknown.join(', ')}. Use ${FLAGS.join(' and ')}.`);
    process.exitCode = 1;
    return;
  }

  const apply = args.includes('--apply');
  const undo = args.includes('--undo');
  const file = backupFile();

  try {
    await connectDB();
    const report = await convertAddresses(mongoose.connection, {
      apply,
      undo,
      backup: async (rows) => {
        fs.appendFileSync(file, rows.map((row) => `${JSON.stringify(row)}\n`).join(''), { mode: 0o600 });
        console.log(`Old values of ${rows[0].collection} saved to ${file}`);
      },
    });

    // Addresses are never printed
    for (const { collection, field, found, changed } of report) {
      const what = `${collection}.${field}: ${found} ${undo ? 'encrypted' : 'plain'}`;
      console.log(apply ? `${what}, ${changed} changed` : what);
    }
    if (!apply) console.log('Nothing was changed. Add --apply to change them.');
  } catch (err) {
    console.error(`Address conversion failed: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

main();
