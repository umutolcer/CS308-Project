import { apiPost } from './client';
import { apiGet } from './client';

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
