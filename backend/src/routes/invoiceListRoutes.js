const express = require('express');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const { listInvoices, managerRoles } = require('../controllers/invoiceListController');

const router = express.Router();

router.get('/', authenticate, authorize(...managerRoles), listInvoices);

module.exports = router;
