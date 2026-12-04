import { expect, test } from 'vitest';

import { canShop } from '../../src/utils/roles';

test('a guest can shop', () => {
  expect(canShop(null)).toBe(true);
});

test('a customer can shop', () => {
  expect(canShop({ role: 'customer' })).toBe(true);
});

test.each(['product_manager', 'sales_manager', 'support_agent'])('a %s cannot shop', (role) => {
  expect(canShop({ role })).toBe(false);
});
