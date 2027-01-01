import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import InvoicesPage from '../../src/pages/InvoicesPage';

vi.mock('../../src/api/invoices', () => ({ getInvoices: vi.fn() }));
vi.mock('../../src/api/orders', () => ({ getInvoicePdf: vi.fn() }));
vi.mock('../../src/utils/saveBlob', () => ({ saveBlob: vi.fn() }));

const { getInvoices } = await import('../../src/api/invoices');
const { getInvoicePdf } = await import('../../src/api/orders');
const { saveBlob } = await import('../../src/utils/saveBlob');

const invoice = {
  orderId: 'o1',
  invoiceNumber: 'INV-O1',
  createdAt: '2026-11-25T10:00:00.000Z',
  customerName: 'Ada Lovelace',
  totalPrice: 89998,
};

beforeEach(() => {
  vi.clearAllMocks();
  getInvoices.mockResolvedValue([invoice]);
});

describe('InvoicesPage print and download', () => {
  test('Print opens the browser print dialog', async () => {
    const user = userEvent.setup();
    window.print = vi.fn();
    render(<InvoicesPage />);
    await screen.findByRole('table');

    await user.click(screen.getByRole('button', { name: 'Print' }));

    expect(window.print).toHaveBeenCalledTimes(1);
  });

  test('Download PDF fetches the invoice of that order and saves it', async () => {
    const user = userEvent.setup();
    const blob = new Blob(['pdf']);
    getInvoicePdf.mockResolvedValue(blob);
    render(<InvoicesPage />);

    await user.click(await screen.findByRole('button', { name: 'Download PDF of INV-O1' }));

    expect(getInvoicePdf).toHaveBeenCalledWith('o1');
    await waitFor(() => expect(saveBlob).toHaveBeenCalledWith(blob, 'INV-O1.pdf'));
  });

  test('shows an error next to the row when the download fails', async () => {
    const user = userEvent.setup();
    getInvoicePdf.mockRejectedValue(new Error('Order not found'));
    render(<InvoicesPage />);

    await user.click(await screen.findByRole('button', { name: 'Download PDF of INV-O1' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not download: Order not found');
    expect(saveBlob).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Download PDF of INV-O1' })).toBeEnabled();
  });

  test('the button is disabled while the PDF is being fetched', async () => {
    const user = userEvent.setup();
    getInvoicePdf.mockReturnValue(new Promise(() => {}));
    render(<InvoicesPage />);

    await user.click(await screen.findByRole('button', { name: 'Download PDF of INV-O1' }));

    expect(screen.getByRole('button', { name: 'Download PDF of INV-O1' })).toBeDisabled();
  });
});