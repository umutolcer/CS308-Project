// At or below this quantity the product page warns that only a few are left
export const LOW_STOCK_LIMIT = 3;

export function isLowStock(quantity) {
  return Number.isInteger(quantity) && quantity > 0 && quantity <= LOW_STOCK_LIMIT;
}

// The text under the price: the exact number is always shown (requirement 3)
export function stockLabel(quantity) {
  return isLowStock(quantity) ? `Only ${quantity} left in stock` : `${quantity} in stock`;
}
