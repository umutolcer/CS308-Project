import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { getInvoicePdf } from '../../src/api/orders';
import InvoiceViewer from '../../src/components/InvoiceViewer';

vi.mock('../../src/api/orders', () => ({ getInvoicePdf: vi.fn() }));

const pdf = new Blob(['%PDF-1.7'], { type: 'application/pdf' });

describe('InvoiceViewer', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    // jsdom has no blob: URLs, so give each file a predictable fake one
    vi.stubGlobal('URL', Object.assign(Object.create(URL), {
      createObjectURL: vi.fn(() => 'blob:invoice-1'),
      revokeObjectURL: vi.fn(),
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('shows a loading message while the invoice is fetched', () => {
    // Arrange: a request that never finishes
    getInvoicePdf.mockReturnValue(new Promise(() => {}));

    // Act
    render(<InvoiceViewer orderId="o1" />);

    // Assert
    expect(screen.getByRole('status')).toHaveTextContent('Loading your invoice…');
    expect(getInvoicePdf).toHaveBeenCalledWith('o1');
  });

  test('shows the invoice PDF on the page', async () => {
    getInvoicePdf.mockResolvedValue(pdf);

    render(<InvoiceViewer orderId="o1" />);

    const frame = await screen.findByTitle('Invoice PDF');
    expect(frame).toHaveAttribute('src', 'blob:invoice-1');
    expect(URL.createObjectURL).toHaveBeenCalledWith(pdf);
  });

  test('offers the same PDF as a download named after the order', async () => {
    getInvoicePdf.mockResolvedValue(pdf);

    render(<InvoiceViewer orderId="o1" />);

    const link = await screen.findByRole('link', { name: 'Download invoice (PDF)' });
    expect(link).toHaveAttribute('href', 'blob:invoice-1');
    expect(link).toHaveAttribute('download', 'invoice-o1.pdf');
  });

  test('shows the error and loads again after Try again', async () => {
    // Arrange: the first request fails, the second one works
    getInvoicePdf
      .mockRejectedValueOnce(Object.assign(new Error('Order not found'), { status: 404 }))
      .mockResolvedValueOnce(pdf);
    const user = userEvent.setup();
    render(<InvoiceViewer orderId="o1" />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load your invoice: Order not found',
    );

    // Act
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    // Assert
    expect(await screen.findByTitle('Invoice PDF')).toBeInTheDocument();
    expect(getInvoicePdf).toHaveBeenCalledTimes(2);
  });

  test('asks the user to log in again when the session expired', async () => {
    getInvoicePdf.mockRejectedValue(Object.assign(new Error('Invalid or expired token'), { status: 401 }));

    render(<InvoiceViewer orderId="o1" />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your session has expired. Please log in again.',
    );
  });

  test('frees the PDF from memory when the page is left', async () => {
    getInvoicePdf.mockResolvedValue(pdf);
    const { unmount } = render(<InvoiceViewer orderId="o1" />);
    await screen.findByTitle('Invoice PDF');

    unmount();

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:invoice-1');
  });

  test('ignores an invoice that arrives after the page was left', async () => {
    // Arrange: control when the request finishes
    let finish;
    getInvoicePdf.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const { unmount } = render(<InvoiceViewer orderId="o1" />);

    // Act
    unmount();
    finish(pdf);
    await Promise.resolve();

    // Assert: no blob: URL was made, so nothing is left in memory
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
});
