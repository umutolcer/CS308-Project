// Load local credentials without printing dotenv's startup message in tests.
require('dotenv').config({ quiet: true });

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const User = require('../src/models/User');
const Product = require('../src/models/Product');
const Order = require('../src/models/Order');
const Comment = require('../src/models/Comment');
const { seedDemo } = require('../src/seed/seedDemo');

// Same file as the staff seed; Git ignores it (*.local.txt)
const CREDENTIALS_FILE = path.join(__dirname, '..', 'staff-credentials.local.txt');

function saveCredentials({ role, email, password }) {
  const header = fs.existsSync(CREDENTIALS_FILE) ? '' : 'role\temail\tpassword\n';
  fs.appendFileSync(CREDENTIALS_FILE, `${header}${role}\t${email}\t${password}\n`, { mode: 0o600 });
}

async function main() {
  try {
    await connectDB();
    const report = await seedDemo({
      UserModel: User,
      ProductModel: Product,
      OrderModel: Order,
      CommentModel: Comment,
      hashPassword: (password) => bcrypt.hash(password, 10),
      makePassword: () => crypto.randomBytes(12).toString('base64url'),
      onCreated: async (entry) => saveCredentials(entry),
    });

    // The passwords themselves are never printed
    console.log(`Customers created: ${report.createdAccounts.length}, already there: ${report.existingAccounts.length}`);
    console.log(`Delivered order: ${report.deliveredOrder}; pending comment: ${report.pendingComment}`);
    if (report.createdAccounts.length) console.log(`Passwords saved to ${CREDENTIALS_FILE}`);
  } catch (err) {
    // Only our own messages are shown; database errors could contain credentials
    console.error(err.message?.startsWith('Run npm run seed') ? err.message : 'Demo seed failed');
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

main();
