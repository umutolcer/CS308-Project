const express = require('express');
const { createDiscount } = require('../controllers/priceController');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');

const router = express.Router();

router.post('/', authenticate, authorize('sales_manager'), createDiscount);

module.exports = router;
