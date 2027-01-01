const mongoose = require('mongoose');
const Product = require('../models/Product');
const User = require('../models/User');
const Wishlist = require('../models/Wishlist');

function validId(value) {
  return typeof value === 'string' && mongoose.isObjectIdOrHexString(value);
}

async function checkCustomer(req, res, next) {
  const id = req.user.id;
  if (!validId(id) || !await User.exists({ _id: id, role: 'customer' })) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
  next();
}

async function getWishlist(req, res) {
  const entries = await Wishlist.find({ user: req.user.id })
    .sort({ createdAt: -1, _id: -1 })
    .populate('product', 'name price imageUrl quantityInStock')
    .lean();

  // A removed product populates as null. Keep products with zero stock.
  const items = entries.filter(entry => entry.product).map(({ product }) => ({
    productId: product._id,
    name: product.name,
    price: product.price,
    imageUrl: product.imageUrl,
    quantityInStock: product.quantityInStock,
  }));
  return res.json({ items });
}

async function addProduct(req, res) {
  const productId = req.body?.productId;
  if (!validId(productId)) {
    return res.status(400).json({ error: 'Invalid product id' });
  }
  if (!await Product.exists({ _id: productId })) {
    return res.status(404).json({ error: 'Product not found' });
  }

  try {
    await Wishlist.create({ user: req.user.id, product: productId });
    return res.status(201).json({ productId });
  } catch (err) {
    // The unique index also prevents duplicates from simultaneous requests.
    if (err.code !== 11000) throw err;
    return res.status(200).json({ productId });
  }
}

async function removeProduct(req, res) {
  const { productId } = req.params;
  if (!validId(productId)) {
    return res.status(400).json({ error: 'Invalid product id' });
  }
  await Wishlist.deleteOne({ user: req.user.id, product: productId });
  return res.status(204).end();
}

module.exports = { checkCustomer, getWishlist, addProduct, removeProduct };
