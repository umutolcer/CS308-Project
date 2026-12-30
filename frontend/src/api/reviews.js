import { apiGet, apiPost } from './client';

const base = (productId) => `/products/${encodeURIComponent(productId)}`;

// Only customers can rate; the backend rejects ratings from users without a delivered purchase
export function submitRating(productId, value) {
  return apiPost(`${base(productId)}/ratings`, { value });
}

// Only approved comments are returned; the list is an array or { comments }
export async function getComments(productId) {
  const data = await apiGet(`${base(productId)}/comments`);
  return Array.isArray(data) ? data : (data?.comments ?? []);
}

export function submitComment(productId, text) {
  return apiPost(`${base(productId)}/comments`, { text });
}