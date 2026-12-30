import { describe, expect, test } from 'vitest';

import { LOW_STOCK_LIMIT, isLowStock, stockLabel } from '../../src/utils/stockLabel';

describe('stockLabel', () => {
  test.each([
    [1, 'Only 1 left in stock'],
    [3, 'Only 3 left in stock'],
    [4, '4 in stock'],
    [20, '20 in stock'],
  ])('%i in stock reads "%s"', (quantity, text) => {
    expect(stockLabel(quantity)).toBe(text);
  });

  test('only 1 to the limit counts as low stock', () => {
    expect(LOW_STOCK_LIMIT).toBe(3);
    expect(isLowStock(0)).toBe(false);
    expect(isLowStock(1)).toBe(true);
    expect(isLowStock(LOW_STOCK_LIMIT)).toBe(true);
    expect(isLowStock(LOW_STOCK_LIMIT + 1)).toBe(false);
    expect(isLowStock(undefined)).toBe(false);
    expect(isLowStock(2.5)).toBe(false);
  });
});
