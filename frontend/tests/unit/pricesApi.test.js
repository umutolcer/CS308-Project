import { afterEach, describe, expect, test, vi } from 'vitest';

import { applyDiscount, setProductPrice } from '../../src/api/prices';

describe('prices API', () => {
  afterEach(() => vi.unstubAllGlobals());

  test('setProductPrice sends the price and returns the product', async () => {
    // Arrange
    const product = { _id: 'p1', listPrice: 1200, price: 1200, discountRate: 0 };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ product }) });
    vi.stubGlobal('fetch', fetchMock);

    // Act & Assert
    await expect(setProductPrice('p1', 1200)).resolves.toEqual(product);
    expect(fetchMock).toHaveBeenCalledWith('/api/products/p1/price', expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ price: 1200 }),
    }));
  });

  test('applyDiscount sends the product ids and the rate', async () => {
    // Arrange
    const answer = { products: [], notified: 1 };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => answer });
    vi.stubGlobal('fetch', fetchMock);

    // Act & Assert
    await expect(applyDiscount(['p1', 'p2'], 20)).resolves.toEqual(answer);
    expect(fetchMock).toHaveBeenCalledWith('/api/discounts', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ productIds: ['p1', 'p2'], rate: 20 }),
    }));
  });
});
