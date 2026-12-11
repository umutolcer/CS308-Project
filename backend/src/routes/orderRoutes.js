const express = require('express');
const orderController = require('../controllers/orderController');
const deliveryController = require('../controllers/deliveryController');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const { getInvoice } = require('../controllers/invoiceController');

const router = express.Router();

router.get('/:id/invoice', authenticate, getInvoice);

// Only customers place orders; staff accounts cannot buy
router.post('/', authenticate, authorize('customer'), orderController.placeOrder);

// The order history of the logged-in user. There is no id in the URL, so nobody can ask for the orders of someone else
router.get('/mine', authenticate, orderController.myOrders);

// A customer cancels their own order; the owner is checked in the service, from the token
router.patch('/:id/cancel', authenticate, authorize('customer'), orderController.cancelOrder);

// Only product managers move an order along: processing -> in-transit -> delivered
router.patch('/:id/status', authenticate, authorize('product_manager'), deliveryController.changeOrderStatus);

module.exports = router;
