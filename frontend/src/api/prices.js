import { apiGet, apiPatch, apiPost } from './client';

// Every product, with `price` and, if it was ever priced, `listPrice` and `discountRate`
export function getPricedProducts() {
  return apiGet('/products');
}

// Sets the price before discount. A running discount stays and is applied to the new price.
// Returns { _id, name, listPrice, price, discountRate }
export async function setProductPrice(productId, price) {
  const { product } = await apiPatch(`/products/${encodeURIComponent(productId)}/price`, { price });
  return product;
}

// Rate in percent; 0 ends the discount.
// Returns { products: [same fields as above], notified: number of emailed customers }
export function applyDiscount(productIds, rate) {
  return apiPost('/discounts', { productIds, rate });
}
