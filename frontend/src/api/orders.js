import { apiGet, apiGetBlob, apiPatch, apiPost } from './client';

// POST /api/orders answers { order: { ... } }; the backend charges the mock bank
export async function placeOrder({ items, deliveryAddress, card }) {
  const { order } = await apiPost('/orders', {
    items: items.map(({ productId, quantity }) => ({ productId, quantity })),
    deliveryAddress,
    card,
  });
  return order;
}

// GET /api/orders/mine answers with { orders: [...] }, newest first, for the logged-in user
export async function getMyOrders() {
  const data = await apiGet('/orders/mine');
  if (!data || !Array.isArray(data.orders)) {
    throw new Error('The server returned an invalid order list');
  }
  return data.orders;
}

// PATCH /api/orders/:id/cancel answers { order: { ... } }. The backend only cancels the
// customer's own order while it is processing (409 otherwise) and puts the stock back.
export async function cancelOrder(orderId) {
  const { order } = await apiPatch(`/orders/${encodeURIComponent(orderId)}/cancel`, {});
  return order;
}

// GET /api/orders/:id/invoice answers with the invoice as a PDF file.
// Only the owner of the order (or a staff account) may read it.
export async function getInvoicePdf(orderId) {
  const blob = await apiGetBlob(`/orders/${encodeURIComponent(orderId)}/invoice`);
  if (!blob || blob.size === 0) {
    throw new Error('The server returned an empty invoice');
  }
  return blob;
}
