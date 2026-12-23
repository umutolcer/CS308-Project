const User = require('../models/User');
const { createOrder, OrderError } = require('../services/orderService');
const { sendInvoiceEmail } = require('../services/invoiceEmail');
const { listMyOrders } = require('../services/myOrdersService');
const { cancelOrder: cancelOrderForUser } = require('../services/cancelOrderService');

// POST /api/orders
// Body: { items: [{ productId, quantity }], deliveryAddress?, card: { number, name, expiry, cvv } }
async function placeOrder(req, res) {
  // The token only holds the user id and role; the home address (the default
  // delivery address) comes from the database
  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  const { items, deliveryAddress, card } = req.body || {};

  let order;
  try {
    order = await createOrder({ user, items, deliveryAddress, card });
  } catch (err) {
    // Expected problems (bad input, missing stock, declined payment) are answered
    // directly; anything else goes to the central error handler as a 500
    if (err instanceof OrderError) {
      return res.status(err.status).json({ error: err.message });
    }
    throw err;
  }

  // This must stay AFTER createOrder: mail failure must never undo a successful
  // payment, restore its stock, or return an error that invites another checkout.
  try {
    await sendInvoiceEmail(order, user);
  } catch {
    // SMTP errors may contain credentials or message contents. Log the order
    // reference only, without logging the raw error or mail configuration.
    console.error(`Invoice email failed for order ${order._id}; the order remains saved.`);
  }
  return res.status(201).json({ order });
}

// GET /api/orders/mine
// The orders of the logged-in user, newest first. The owner comes from the token only.
async function myOrders(req, res) {
  try {
    const orders = await listMyOrders(req.user.id);
    return res.json({ orders });
  } catch (err) {
    if (err instanceof OrderError) {
      return res.status(err.status).json({ error: err.message });
    }
    throw err;
  }
}

// PATCH /api/orders/:id/cancel
// The customer cancels their own order while it is processing; the stock goes back.
async function cancelOrder(req, res) {
  try {
    const order = await cancelOrderForUser(req.params.id, req.user.id);
    return res.json({ order });
  } catch (err) {
    if (err instanceof OrderError) {
      return res.status(err.status).json({ error: err.message });
    }
    throw err;
  }
}

module.exports = { placeOrder, myOrders, cancelOrder };
