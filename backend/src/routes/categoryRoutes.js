const express = require('express');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const { getCategories, createCategory, deleteCategory } = require('../controllers/categoryController');

const router = express.Router();

router.get('/', getCategories);
router.post('/', authenticate, authorize('product_manager'), createCategory);
router.delete('/:id', authenticate, authorize('product_manager'), deleteCategory);

module.exports = router;
