const mongoose = require('mongoose');
const Product = require('../models/Product');

const Category = require('../models/Category');

// GET /api/categories
async function getCategories(req, res) {
  const categories = await Category.find().sort({ name: 1 });
  res.json(categories);
}

async function createCategory(req, res) {
  const name = req.body?.name;
  if (typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Category name is required' });
  }
  try {
    const category = await Category.create({ name: name.trim() });
    return res.status(201).json(category);
  } catch (err) {
    if (err.code !== 11000) throw err;
    return res.status(409).json({ error: 'Category name already exists' });
  }
}

async function deleteCategory(req, res) {
  const id = req.params.id;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: 'Invalid category id' });
  }
  if (await Product.exists({ category: id })) {
    return res.status(409).json({ error: 'Remove the products in this category first' });
  }
  if (!await Category.findByIdAndDelete(id)) {
    return res.status(404).json({ error: 'Category not found' });
  }
  return res.status(204).end();
}

module.exports = { getCategories, createCategory, deleteCategory };
