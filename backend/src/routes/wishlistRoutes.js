const express = require('express');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const { checkCustomer, getWishlist, addProduct, removeProduct } = require('../controllers/wishlistController');

const router = express.Router();

router.use(authenticate, authorize('customer'), checkCustomer);
router.get('/', getWishlist);
router.post('/', addProduct);
router.delete('/:productId', removeProduct);

module.exports = router;
