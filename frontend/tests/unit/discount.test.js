import { describe, expect, test } from 'vitest';

import { discountedPrice, getListPrice, isDiscounted, parsePrice, parseRate } from '../../src/utils/discount';

describe('discount helpers', () => {
  test.each([
    [1000, 20, 800],
    [44999, 15, 38249.15],
    [99.99, 33, 66.99],
    [1000, 0, 1000],
  ])('%s with %s%% off is %s', (listPrice, rate, expected) => {
    expect(discountedPrice(listPrice, rate)).toBe(expected);
  });

  test('a product that never had a discount uses its price as the list price', () => {
    expect(getListPrice({ price: 500 })).toBe(500);
    expect(getListPrice({ price: 400, listPrice: 500 })).toBe(500);
  });

  test('only a product with a rate and a higher list price is discounted', () => {
    expect(isDiscounted({ price: 400, listPrice: 500, discountRate: 20 })).toBe(true);
    expect(isDiscounted({ price: 500, listPrice: 500, discountRate: 0 })).toBe(false);
    expect(isDiscounted({ price: 500 })).toBe(false);
  });

  test.each([['1200', 1200], ['1200.50', 1200.5], [' 1200,5 ', 1200.5]])('reads the price "%s"', (text, price) => {
    expect(parsePrice(text)).toBe(price);
  });

  test.each(['', '0', '-5', 'abc', '1.200', '1e3'])('refuses the price "%s"', (text) => {
    expect(parsePrice(text)).toBeNull();
  });

  test.each([['20', 20], ['12.5', 12.5], ['90', 90]])('reads the rate "%s"', (text, rate) => {
    expect(parseRate(text)).toBe(rate);
  });

  test.each(['', '0', '91', '-10', '20%'])('refuses the rate "%s"', (text) => {
    expect(parseRate(text)).toBeNull();
  });
});
