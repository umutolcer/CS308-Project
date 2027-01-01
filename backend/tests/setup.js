// A fixed key only for the tests; the real one is in .env and never in Git
process.env.DATA_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
