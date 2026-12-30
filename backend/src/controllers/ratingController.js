const mongoose = require('mongoose');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Rating = require('../models/Rating');
const { MIN_RATING, MAX_RATING } = require('../models/Rating');

// POST /api/products/:id/ratings
// Body: { value: 1-5 }
async function rateProduct(req, res) {
  const { id } = req.params;
  const userId = req.user.id;
  const { value } = req.body || {};

  // Mongoose would throw a CastError (500) for a malformed id
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ error: 'Invalid product id' });
  }

  // typeof check so strings like "5" are rejected instead of being cast
  if (typeof value !== 'number' || !Number.isInteger(value) || value < MIN_RATING || value > MAX_RATING) {
    return res.status(400).json({
      error: `Rating must be a whole number from ${MIN_RATING} to ${MAX_RATING}`,
    });
  }

  if (!(await Product.exists({ _id: id }))) {
    return res.status(404).json({ error: 'Product not found' });
  }

  // Only customers who received the product may rate it
  const hasDelivered = await Order.exists({
    user: userId,
    status: 'delivered',
    'items.product': id,
  });
  if (!hasDelivered) {
    return res.status(403).json({
      error: 'You can only rate products from your delivered orders',
    });
  }

  let result;
  try {
    result = await saveRating(id, userId, value);
  } catch (err) {
    // Two first ratings from the same customer at the same moment can both try
    // to insert; the loser hits the unique index and its transaction is rolled
    // back. Running it again updates the rating the other request saved.
    if (err.code !== 11000) throw err;
    result = await saveRating(id, userId, value);
  }

  // The product was deleted after the existence check above
  if (!result) {
    return res.status(404).json({ error: 'Product not found' });
  }

  // 201 for a first rating, 200 when an existing rating was replaced
  return res.status(result.isNew ? 201 : 200).json({
    rating: { product: id, user: userId, value },
    averageRating: result.product.averageRating,
    ratingCount: result.product.ratingCount,
  });
}

// Saves the rating and updates the product's rating summary in one
// transaction, so either both writes are kept or neither is. If the summary
// update fails, the rating is rolled back too, and a retry starts again from
// the original state with the correct sum change.
// Resolves to { isNew, product }, or null if the product no longer exists.
async function saveRating(productId, userId, value) {
  const session = await mongoose.startSession();
  try {
    let result = null;

    // withTransaction runs the callback again on temporary errors such as a
    // write conflict with another rating of the same product, so everything
    // the callback sets is computed inside it
    await session.withTransaction(async () => {
      result = null;

      // Rating again replaces the old rating. With new: false the upsert
      // returns the previous rating (null for a first rating), which is needed
      // to correct the product's rating sum.
      const previous = await Rating.findOneAndUpdate(
        { product: productId, user: userId },
        { $set: { value } },
        { upsert: true, new: false, runValidators: true, session }
      );

      const isNew = !previous;
      const sumChange = value - (isNew ? 0 : previous.value);
      const countChange = isNew ? 1 : 0;

      // The second stage sees the values set by the first
      const product = await Product.findByIdAndUpdate(
        productId,
        [
          {
            $set: {
              ratingSum: { $add: [{ $ifNull: ['$ratingSum', 0] }, sumChange] },
              ratingCount: { $add: [{ $ifNull: ['$ratingCount', 0] }, countChange] },
            },
          },
          {
            $set: {
              averageRating: { $round: [{ $divide: ['$ratingSum', '$ratingCount'] }, 2] },
            },
          },
        ],
        { new: true, session }
      ).select('averageRating ratingCount');

      if (!product) {
        // Do not keep a rating for a product that no longer exists
        await session.abortTransaction();
        return;
      }

      result = { isNew, product };
    });

    return result;
  } finally {
    await session.endSession();
  }
}

module.exports = { rateProduct };
