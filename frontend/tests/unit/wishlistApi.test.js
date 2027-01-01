import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { addToWishlist, getWishlist, removeFromWishlist } from '../../src/api/wishlist';
import { setToken } from '../../src/auth/tokenStorage';

describe('wish list API', () => {
  beforeEach(() => {
    localStorage.clear();
    setToken('test-token');
  });
  afterEach(() => vi.unstubAllGlobals());

  function stubFetch(response) {
    const fetchMock = vi.fn().mockResolvedValue(response);
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  test('getWishlist returns the items', async () => {
    // Arrange
    const items = [{ productId: 'p1', name: 'MacBook Air' }];
    const fetchMock = stubFetch({ ok: true, json: async () => ({ items }) });

    // Act & Assert
    await expect(getWishlist()).resolves.toEqual(items);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/wishlist');
  });

  test('addToWishlist posts the product id', async () => {
    // Arrange
    const fetchMock = stubFetch({ ok: true, json: async () => ({ productId: 'p1' }) });

    // Act
    await addToWishlist('p1');

    // Assert
    expect(fetchMock).toHaveBeenCalledWith('/api/wishlist', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ productId: 'p1' }),
    }));
  });

  test('removeFromWishlist sends a DELETE with the token and accepts a 204 without a body', async () => {
    // Arrange
    const fetchMock = stubFetch({
      ok: true,
      status: 204,
      json: async () => { throw new SyntaxError('no body'); },
    });

    // Act & Assert
    await expect(removeFromWishlist('p1')).resolves.toEqual({});
    expect(fetchMock).toHaveBeenCalledWith('/api/wishlist/p1', expect.objectContaining({
      method: 'DELETE',
      headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
    }));
  });

  test('passes on the error message of the backend', async () => {
    // Arrange
    stubFetch({ ok: false, status: 404, json: async () => ({ error: 'Product not found' }) });

    // Act & Assert
    await expect(addToWishlist('gone')).rejects.toMatchObject({ status: 404, message: 'Product not found' });
  });
});
