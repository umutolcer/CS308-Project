const mongoose = require('mongoose');
const Product = require('../models/Product');

const MAX_DISCOUNT = 90;
const MAX_PRODUCTS = 100;

class PriceError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'PriceError';
    this.status = status;
  }
}

const discounted = (listPrice, rate) => Math.round(listPrice * (100 - rate)) / 100;

const toResult = (product) => ({
  _id: String(product._id),
  name: product.name,
  listPrice: product.listPrice,
  price: product.price,
  discountRate: product.discountRate,
});

function checkId(id) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new PriceError('Invalid product id', 400);
  }
}

// Sets the price before discount. A running discount stays and is applied to the new price.
async function setPrice(productId, price, { ProductModel = Product } = {}) {
  checkId(productId);
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
    throw new PriceError('Price must be a number above 0', 400);
  }

  const product = await ProductModel.findById(productId);
  if (!product) throw new PriceError('Product not found', 404);

  product.listPrice = Math.round(price * 100) / 100;
  product.price = discounted(product.listPrice, product.discountRate || 0);
  await product.save();
  return toResult(product);
}

/*
 * Applies a discount in percent to the selected products; 0 removes the discount.
 * Every product is looked up before anything is changed, so an unknown id changes
 * nothing. `cheaper` holds the products whose price really went down.
 */
async function applyDiscount(productIds, rate, { ProductModel = Product } = {}) {
  if (!Array.isArray(productIds) || productIds.length === 0 || productIds.length > MAX_PRODUCTS) {
    throw new PriceError(`Choose between 1 and ${MAX_PRODUCTS} products`, 400);
  }
  productIds.forEach(checkId);
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0 || rate > MAX_DISCOUNT) {
    throw new PriceError(`Discount must be a number from 0 to ${MAX_DISCOUNT}`, 400);
  }

  const ids = [...new Set(productIds.map(String))];
  const products = await ProductModel.find({ _id: { $in: ids } });
  if (products.length !== ids.length) throw new PriceError('One of the products was not found', 404);

  const cheaper = [];
  for (const product of products) {
    const before = product.price;
    // Always calculated from the list price, so discounts never stack
    product.listPrice = product.listPrice ?? product.price;
    product.discountRate = rate;
    product.price = discounted(product.listPrice, rate);
    await product.save();
    if (product.price < before) cheaper.push(toResult(product));
  }

  return { products: products.map(toResult), cheaper };
}

module.exports = { setPrice, applyDiscount, PriceError, MAX_DISCOUNT, MAX_PRODUCTS };
