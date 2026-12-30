const mongoose = require('mongoose');
const checkEncryptionKey = require('./encryptionCheck');
const { requireEncryptionKey } = require('../utils/fieldEncryption');

async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI is not set. Copy .env.example to .env and fill it in.');
  }

  try {
    requireEncryptionKey();
  } catch (err) {
    console.error(err.message);
    throw err;
  }

  try {
    const conn = await mongoose.connect(uri);
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  } catch (err) {
    // Log only the message so the connection string never reaches the logs
    console.error(`MongoDB connection failed: ${err.message}`);
    throw err;
  }

  try {
    await checkEncryptionKey(mongoose.connection);
  } catch (err) {
    console.error(err.message);
    throw err;
  }

  // Report drops and reconnects once the initial connection is up
  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected');
  });
  mongoose.connection.on('reconnected', () => {
    console.log('MongoDB reconnected');
  });

  return mongoose.connection;
}

module.exports = connectDB;
