// Load local credentials without printing dotenv's startup message in tests.
require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const Product = require('../src/models/Product');
const updateProductImages = require('../src/seed/updateProductImages');

// Replaces the placeholder pictures of an existing database (npm run seed:images)
async function main() {
    try {
        await connectDB();
        const updated = await updateProductImages({ Product });
        console.log(`Product pictures updated: ${updated}`);
    } catch {
        // Avoid logging errors that could contain database credentials.
        console.error('Updating the product pictures failed');
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}

main();
