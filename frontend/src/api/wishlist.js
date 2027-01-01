import { apiDelete, apiGet, apiPost } from './client';

// Newest first: [{ productId, name, price, imageUrl, quantityInStock }]
export async function getWishlist() {
  const { items } = await apiGet('/wishlist');
  return items;
}

// Adding a product that is already saved is not an error
export function addToWishlist(productId) {
  return apiPost('/wishlist', { productId });
}

export function removeFromWishlist(productId) {
  return apiDelete(`/wishlist/${encodeURIComponent(productId)}`);
}
