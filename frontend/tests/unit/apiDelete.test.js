import { afterEach, describe, expect, test, vi } from 'vitest';

import { apiDelete } from '../../src/api/client';

function mockFetch(response) {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiDelete', () => {
  test('sends DELETE without a body and accepts an empty 204 answer', async () => {
    const fetchMock = mockFetch({
      ok: true,
      status: 204,
      json: () => Promise.reject(new Error('no body')),
    });

    await expect(apiDelete('/categories/c1')).resolves.toEqual({});

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/categories/c1');
    expect(options.method).toBe('DELETE');
    expect(options.body).toBeUndefined();
  });

  test('throws an ApiError with the backend message and status', async () => {
    mockFetch({
      ok: false,
      status: 409,
      json: async () => ({ error: 'Category still has products' }),
    });

    await expect(apiDelete('/categories/c1')).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Category still has products',
      status: 409,
    });
  });

  test('reports a network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    await expect(apiDelete('/categories/c1')).rejects.toMatchObject({
      message: 'Could not reach the server',
      status: 0,
    });
  });
});