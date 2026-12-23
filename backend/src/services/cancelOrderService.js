const mongoose = require('mongoose');
const Order = require('../models/Order');
const stockService = require('./stockService');
const { OrderError } = require('./orderService');

/*
 * Cancels an order of the logged-in customer and puts its stock back.
 *
 * Only the owner can cancel, and only while the order is still "processing".
 * The status check and the change are one atomic update, so a double click, or
 * a product manager shipping the order at the same moment, cannot cancel it
 * twice or cancel an order that is already on its way. The stock is restored
 * only by the request that really cancelled the order.
 *
 * Dependencies can be replaced by unit-test mocks.
 */
async function cancelOrder(orderId, userId, { OrderModel = Order, stock = stockService } = {}) {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new OrderError('Invalid order id', 400);
  }

  const cancelled = await OrderModel.findOneAndUpdate(
    { _id: orderId, user: userId, status: 'processing' },
    { $set: { status: 'cancelled' } },
    { new: true }
  ).lean();

  if (!cancelled) {
    // Find out why, without telling a stranger that the order exists
    const order = await OrderModel.findOne({ _id: orderId, user: userId }).select('status').lean();
    if (!order) {
      throw new OrderError('Order not found', 404);
    }
    throw new OrderError(`Only processing orders can be cancelled; this order is ${order.status}`, 409);
  }

  await stock.increaseStockForOrder(
    cancelled.items.map((item) => ({ productId: item.product, quantity: item.quantity }))
  );

  return cancelled;
}

module.exports = { cancelOrder };
