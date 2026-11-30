const mongoose = require('mongoose');
const Order = require('../models/Order');
const User = require('../models/User');
const { generateInvoicePdf } = require('../services/invoicePdf');

// These are the staff roles already defined by the User model.
const STAFF_ROLES = ['sales_manager', 'product_manager', 'support_agent'];

// GET /api/orders/:id/invoice
async function getInvoice(req, res) {
  if (!mongoose.isObjectIdOrHexString(req.user?.id)) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  // Check the current account/role, so a deleted account or an old staff token
  // cannot keep reading invoices after access has been removed.
  const viewer = await User.findById(req.user.id).select('name role');
  if (!viewer) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ error: 'Invalid order id' });
  }

  const order = await Order.findById(req.params.id);
  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const isOwner = String(order.user) === String(viewer._id);
  if (!isOwner && !STAFF_ROLES.includes(viewer.role)) {
    return res.status(403).json({ error: 'You do not have permission to view this invoice' });
  }

  // New orders have a name snapshot. Older orders need the owner's account,
  // never the staff member's name or their current home address.
  let customerName = order.customerName;
  if (!customerName) {
    const customer = isOwner ? viewer : await User.findById(order.user).select('name');
    customerName = customer?.name || 'Customer account unavailable';
  }

  const pdf = await generateInvoicePdf(order, customerName);
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="invoice-${order._id}.pdf"`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  return res.send(pdf);
}

module.exports = { getInvoice };
