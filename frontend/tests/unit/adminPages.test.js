import { describe, expect, test } from 'vitest';

import { adminPagesFor, isAdminRole, rolesForAdminPage } from '../../src/admin/adminPages';

describe('adminPages', () => {
  test.each(['product_manager', 'sales_manager'])('%s may open the manager area', (role) => {
    expect(isAdminRole(role)).toBe(true);
  });

  test.each(['customer', 'support_agent', undefined])('%s may not open the manager area', (role) => {
    expect(isAdminRole(role)).toBe(false);
  });

  test('a product manager gets the delivery list, the comment approval page and the products page, in order', () => {
    expect(adminPagesFor('product_manager').map((page) => page.path)).toEqual(['deliveries', 'comments', 'products']);
  });

  test('a sales manager does not get the product manager pages', () => {
    expect(adminPagesFor('sales_manager').map((page) => page.path)).not.toContain('deliveries');
    expect(adminPagesFor('sales_manager').map((page) => page.path)).not.toContain('comments');
    expect(adminPagesFor('sales_manager').map((page) => page.path)).not.toContain('products');
  });

  test('a customer gets no pages', () => {
    expect(adminPagesFor('customer')).toEqual([]);
  });

  test('the route of a page uses the same roles as its sidebar link', () => {
    expect(rolesForAdminPage('deliveries')).toEqual(['product_manager']);
  });

  test('an unknown page is open to nobody', () => {
    expect(rolesForAdminPage('does-not-exist')).toEqual([]);
  });
});
