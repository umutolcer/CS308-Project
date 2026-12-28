import { beforeEach, describe, expect, test, vi } from 'vitest';

import { apiGet, apiGetBlob, apiPatch } from '../../src/api/client';
import { cancelOrder, getInvoicePdf, getMyOrders } from '../../src/api/orders';

vi.mock('../../src/api/client', () => ({
  apiGet: vi.fn(),
  apiGetBlob: vi.fn(),
  apiPatch: vi.fn(),
  apiPost: vi.fn(),
}));

describe('orders API', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test('getMyOrders requests the logged-in user\'s orders and returns the list', async () => {
    // Arrange
    const orders = [{ _id: 'o1' }, { _id: 'o2' }];
    apiGet.mockResolvedValue({ orders });

    // Act
    const result = await getMyOrders();

    // Assert
    expect(apiGet).toHaveBeenCalledWith('/orders/mine');
    expect(result).toEqual(orders);
  });

  test('getMyOrders returns an empty list when the user has no orders', async () => {
    apiGet.mockResolvedValue({ orders: [] });

    await expect(getMyOrders()).resolves.toEqual([]);
  });

  test.each([
    ['null', null],
    ['a plain array', [{ _id: 'o1' }]],
    ['an object without orders', { items: [] }],
  ])('getMyOrders rejects %s as an invalid response', async (_label, body) => {
    apiGet.mockResolvedValue(body);

    await expect(getMyOrders()).rejects.toThrow('The server returned an invalid order list');
  });

  test('getMyOrders passes API errors through unchanged', async () => {
    const error = Object.assign(new Error('Unauthorized'), { status: 401 });
    apiGet.mockRejectedValue(error);

    await expect(getMyOrders()).rejects.toBe(error);
  });

  test('getInvoicePdf requests the invoice of the given order and returns the PDF', async () => {
    // Arrange
    const pdf = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
    apiGetBlob.mockResolvedValue(pdf);

    // Act
    const result = await getInvoicePdf('665f1c2b9a1d4e0012345678');

    // Assert
    expect(apiGetBlob).toHaveBeenCalledWith('/orders/665f1c2b9a1d4e0012345678/invoice');
    expect(result).toBe(pdf);
  });

  test('getInvoicePdf escapes the order id so it stays one path segment', async () => {
    apiGetBlob.mockResolvedValue(new Blob(['x']));

    await getInvoicePdf('a/b?c');

    expect(apiGetBlob).toHaveBeenCalledWith('/orders/a%2Fb%3Fc/invoice');
  });

  test('getInvoicePdf rejects an empty file', async () => {
    apiGetBlob.mockResolvedValue(new Blob([]));

    await expect(getInvoicePdf('o1')).rejects.toThrow('The server returned an empty invoice');
  });

  test('getInvoicePdf passes API errors through unchanged', async () => {
    const error = Object.assign(new Error('Order not found'), { status: 404 });
    apiGetBlob.mockRejectedValue(error);

    await expect(getInvoicePdf('o1')).rejects.toBe(error);
  });

  test('cancelOrder sends a PATCH for the given order and returns the cancelled order', async () => {
    const order = { _id: 'o1', status: 'cancelled' };
    apiPatch.mockResolvedValue({ order });

    const result = await cancelOrder('o1');

    expect(apiPatch).toHaveBeenCalledWith('/orders/o1/cancel', {});
    expect(result).toEqual(order);
  });

  test('cancelOrder passes API errors through unchanged', async () => {
    const error = Object.assign(new Error('Only processing orders can be cancelled'), { status: 409 });
    apiPatch.mockRejectedValue(error);

    await expect(cancelOrder('o1')).rejects.toBe(error);
  });
});
