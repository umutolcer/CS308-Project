const { setPrice, applyDiscount, PriceError } = require('../services/priceService');
const { notifyWishlists } = require('../services/discountEmail');

function answer(err, res) {
  if (err instanceof PriceError) {
    return res.status(err.status).json({ error: err.message });
  }
  throw err;
}

// PATCH /api/products/:id/price  { price }
async function changePrice(req, res) {
  try {
    const product = await setPrice(req.params.id, req.body?.price);
    return res.json({ product });
  } catch (err) {
    return answer(err, res);
  }
}

// POST /api/discounts  { productIds, rate }
async function createDiscount(req, res) {
  let result;
  try {
    result = await applyDiscount(req.body?.productIds, req.body?.rate);
  } catch (err) {
    return answer(err, res);
  }

  // The prices are already saved, so a mail problem must not turn this into an error
  let notified = 0;
  try {
    notified = await notifyWishlists(result.cheaper);
  } catch {
    // SMTP errors may contain credentials, so the raw error is not logged
    console.error('Discount saved, but the wish list emails could not be sent');
  }
  return res.json({ products: result.products, notified });
}

module.exports = { changePrice, createDiscount };
