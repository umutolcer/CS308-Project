import { apiPost } from './client';

const base = (productId) => `/products/${encodeURIComponent(productId)}`;

// Only customers can rate; the backend rejects ratings from users without a delivered purchase
export function submitRating(productId, value) {
  return apiPost(`${base(productId)}/ratings`, { value });
}