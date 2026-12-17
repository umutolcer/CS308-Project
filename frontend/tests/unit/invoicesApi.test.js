import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('../../src/api/client', () => ({ apiGet: vi.fn() }));

const { apiGet } = await import('../../src/api/client');
const { getInvoices } = await import('../../src/api/invoices');

const invoice = {
  orderId: 'o1',
  invoiceNumber: 'INV-O1',
  createdAt: '2026-11-25T10:00:00.000Z',
  customerName: 'Ada',
  totalPrice: 89998,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('getInvoices', () => {
  test('requests all invoices when no dates are given', async () => {
    apiGet.mockResolvedValue({ invoices: [invoice] });

    await expect(getInvoices()).resolves.toEqual([invoice]);
    expect(apiGet).toHaveBeenCalledWith('/invoices');
  });

  test('sends both dates as query parameters', async () => {
    apiGet.mockResolvedValue({ invoices: [] });

    await getInvoices({ from: '2026-11-01', to: '2026-11-30' });

    expect(apiGet).toHaveBeenCalledWith('/invoices?from=2026-11-01&to=2026-11-30');
  });

  test('sends only the date that is set', async () => {
    apiGet.mockResolvedValue({ invoices: [] });

    await getInvoices({ from: '2026-11-01', to: '' });

    expect(apiGet).toHaveBeenCalledWith('/invoices?from=2026-11-01');
  });

  test.each([
    ['no invoices field', {}],
    ['invoices not an array', { invoices: 'x' }],
    ['a missing invoice number', { invoices: [{ ...invoice, invoiceNumber: '' }] }],
    ['a negative total', { invoices: [{ ...invoice, totalPrice: -1 }] }],
    ['a null entry', { invoices: [null] }],
  ])('rejects a malformed response: %s', async (_name, response) => {
    apiGet.mockResolvedValue(response);

    await expect(getInvoices()).rejects.toThrow('invalid invoice list');
  });

  test('passes an api error on', async () => {
    apiGet.mockRejectedValue(new Error('Could not reach the server'));

    await expect(getInvoices()).rejects.toThrow('Could not reach the server');
  });
});