const mongoose = require('mongoose');
const Order = require('../models/Order');
const User = require('../models/User');

const managerRoles = ['sales_manager', 'product_manager'];

// Invoice PDFs show UTC dates. Round-trip to reject dates like February 30.
function parseDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const day = new Date(value + 'T00:00:00.000Z');
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== value) return null;
  return day;
}

// Older orders have no name snapshot. Fetch just those owners in one query.
async function loadMissingNames(orders) {
  const ids = new Set();
  for (const order of orders) {
    if (!order.customerName?.trim() && order.user) ids.add(String(order.user));
  }
  if (!ids.size) return new Map();

  const customers = await User.find({ _id: { $in: [...ids] } }).select('name').lean();
  return new Map(customers.map(customer => [String(customer._id), customer.name?.trim()]));
}

// GET /api/invoices?from=YYYY-MM-DD&to=YYYY-MM-DD
async function listInvoices(req, res) {
  const id = req.user.id;
  if (typeof id !== 'string' || !mongoose.isObjectIdOrHexString(id)) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  // A valid token may outlive the account or its manager permissions.
  const viewer = await User.findById(id).select('role');
  if (!viewer) return res.status(401).json({ error: 'Invalid or expired token' });
  if (!managerRoles.includes(viewer.role)) {
    return res.status(403).json({ error: 'Manager access required' });
  }

  const from = parseDay(req.query.from);
  const to = parseDay(req.query.to);
  if (!from || !to) {
    return res.status(400).json({ error: 'Both from and to must be valid YYYY-MM-DD dates' });
  }
  if (from > to) {
    return res.status(400).json({ error: 'The start date must be on or before the end date' });
  }

  // Include the entire last day, stopping just before the next midnight.
  const endExclusive = new Date(to);
  endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
  const orders = await Order.find({ createdAt: { $gte: from, $lt: endExclusive } })
    .select('_id createdAt user customerName totalPrice status')
    .sort({ createdAt: -1, _id: -1 })
    .lean();
  const accountNames = await loadMissingNames(orders);

  // Use the existing authenticated PDF endpoint only when a manager opens an invoice.
  const invoices = orders.map(order => ({
    orderId: order._id,
    invoiceNumber: `INV-${String(order._id).toUpperCase()}`,
    createdAt: order.createdAt,
    customerName: order.customerName?.trim() || accountNames.get(String(order.user)) || 'Customer account unavailable',
    totalPrice: order.totalPrice,
    status: order.status,
    pdfUrl: `/api/orders/${order._id}/invoice`,
  }));
  res.set('Cache-Control', 'private, no-store');
  return res.json({ invoices });
}

module.exports = { listInvoices, managerRoles };
