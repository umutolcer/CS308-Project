// The same limits as the backend (priceService.js)
export const MAX_DISCOUNT = 90;
export const MAX_PRODUCTS = 100;

// The price before any discount. Products that never had a discount have no listPrice.
export function getListPrice(product) {
  return product.listPrice ?? product.price;
}

export function isDiscounted(product) {
  return product.discountRate > 0 && product.listPrice > product.price;
}

// Same formula as the backend: always from the list price, rounded to two decimals
export function discountedPrice(listPrice, rate) {
  return Math.round(listPrice * (100 - rate)) / 100;
}

// Digits with at most two decimals. "1.200" is refused, because it could mean 1200 or 1.2.
const NUMBER = /^\d+([.,]\d{1,2})?$/;

function parseNumber(text) {
  return NUMBER.test(text.trim()) ? Number(text.trim().replace(',', '.')) : null;
}

// Both return the number, or null when the text is not valid
export function parsePrice(text) {
  const price = parseNumber(text);
  return price > 0 ? price : null;
}

export function parseRate(text) {
  const rate = parseNumber(text);
  return rate > 0 && rate <= MAX_DISCOUNT ? rate : null;
}
