import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { getInvoicePdf } from '../../src/api/orders';
import OrderConfirmationPage from '../../src/pages/OrderConfirmationPage';
import { formatPrice } from '../../src/utils/formatPrice';

vi.mock('../../src/api/orders', () => ({ getInvoicePdf: vi.fn() }));

function renderPage(entry) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/order-confirmation" element={<OrderConfirmationPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('OrderConfirmationPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    // The invoice request stays pending unless a test says otherwise
    getInvoicePdf.mockReturnValue(new Promise(() => {}));
    vi.stubGlobal('URL', Object.assign(Object.create(URL), {
      createObjectURL: vi.fn(() => 'blob:invoice-o1'),
      revokeObjectURL: vi.fn(),
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('shows the order number and the total paid', () => {
    renderPage({
      pathname: '/order-confirmation',
      state: { order: { _id: 'o1', totalPrice: 32997 } },
    });

    expect(screen.getByRole('heading', { name: 'Thank you for your order' })).toBeInTheDocument();
    expect(screen.getByText('o1')).toBeInTheDocument();
    expect(screen.getByText(formatPrice(32997))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continue shopping' })).toHaveAttribute('href', '/');
  });

  test('does not show a total when the order has none', () => {
    renderPage({ pathname: '/order-confirmation', state: { order: { _id: 'o1' } } });

    expect(screen.queryByText(/Total paid/)).not.toBeInTheDocument();
  });

  test('without an order, shows a message and a link home', () => {
    renderPage('/order-confirmation');

    expect(screen.getByText("We couldn't find an order to show.")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
  });

  test('warns when the cart could not be emptied', () => {
    renderPage({
      pathname: '/order-confirmation',
      state: { order: { _id: 'o1', totalPrice: 100 }, cartCleared: false },
    });

    expect(screen.getByRole('alert')).toHaveTextContent('could not empty your cart');
  });

  test('shows no warning when the cart was emptied', () => {
    renderPage({
      pathname: '/order-confirmation',
      state: { order: { _id: 'o1', totalPrice: 100 }, cartCleared: true },
    });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('shows the invoice of the new order under the confirmation', async () => {
    // Arrange
    getInvoicePdf.mockResolvedValue(new Blob(['%PDF-1.7'], { type: 'application/pdf' }));

    // Act
    renderPage({ pathname: '/order-confirmation', state: { order: { _id: 'o1', totalPrice: 100 } } });

    // Assert
    expect(screen.getByRole('heading', { name: 'Invoice' })).toBeInTheDocument();
    expect(await screen.findByTitle('Invoice PDF')).toHaveAttribute('src', 'blob:invoice-o1');
    expect(getInvoicePdf).toHaveBeenCalledWith('o1');
  });

  test('does not ask for an invoice when there is no order', () => {
    renderPage('/order-confirmation');

    expect(getInvoicePdf).not.toHaveBeenCalled();
  });
});
