import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { apiGetBlob, ApiError } from '../../src/api/client';
import { notifySessionExpired } from '../../src/auth/sessionEvents';
import { getToken } from '../../src/auth/tokenStorage';

vi.mock('../../src/auth/tokenStorage', () => ({ getToken: vi.fn() }));
vi.mock('../../src/auth/sessionEvents', () => ({ notifySessionExpired: vi.fn() }));

function mockFetchResponse(status, { blob, json } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    blob: vi.fn().mockResolvedValue(blob),
    json: json === undefined ? vi.fn().mockRejectedValue(new Error('not json')) : vi.fn().mockResolvedValue(json),
  };
}

describe('apiGetBlob', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('requests the path under /api with the login token and returns the file', async () => {
    // Arrange
    const file = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
    const fetchMock = vi.fn().mockResolvedValue(mockFetchResponse(200, { blob: file }));
    vi.stubGlobal('fetch', fetchMock);
    getToken.mockReturnValue('token-123');

    // Act
    const result = await apiGetBlob('/orders/o1/invoice');

    // Assert
    expect(fetchMock).toHaveBeenCalledWith('/api/orders/o1/invoice', {
      headers: { Authorization: 'Bearer token-123' },
    });
    expect(result).toBe(file);
  });

  test('sends no Authorization header when nobody is logged in', async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockFetchResponse(200, { blob: new Blob(['x']) }));
    vi.stubGlobal('fetch', fetchMock);
    getToken.mockReturnValue(null);

    await apiGetBlob('/orders/o1/invoice');

    expect(fetchMock).toHaveBeenCalledWith('/api/orders/o1/invoice', { headers: {} });
  });

  test('throws ApiError with the backend message on 403', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        mockFetchResponse(403, { json: { error: 'You do not have permission to view this invoice' } }),
      ),
    );

    const promise = apiGetBlob('/orders/o1/invoice');

    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise).rejects.toMatchObject({
      status: 403,
      message: 'You do not have permission to view this invoice',
    });
  });

  test('uses a fallback message when the error body is not json', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockFetchResponse(500)));

    await expect(apiGetBlob('/orders/o1/invoice')).rejects.toMatchObject({
      status: 500,
      message: 'Request failed',
    });
  });

  test('throws ApiError with status 0 when the server is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(apiGetBlob('/orders/o1/invoice')).rejects.toMatchObject({
      status: 0,
      message: 'Could not reach the server',
    });
  });

  test('reports an expired session when a request with a token gets 401', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(mockFetchResponse(401, { json: { error: 'Invalid or expired token' } })),
    );
    getToken.mockReturnValue('old-token');

    await expect(apiGetBlob('/orders/o1/invoice')).rejects.toMatchObject({ status: 401 });

    expect(notifySessionExpired).toHaveBeenCalledTimes(1);
  });
});
