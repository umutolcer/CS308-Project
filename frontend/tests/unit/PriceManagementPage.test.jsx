import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import App from '../../src/App';
import { applyDiscount, getPricedProducts, setProductPrice } from '../../src/api/prices';
import { AuthContext } from '../../src/auth/authContext';
import PriceManagementPage from '../../src/pages/PriceManagementPage';

vi.mock('../../src/api/prices', () => ({
  getPricedProducts: vi.fn(),
  setProductPrice: vi.fn(),
  applyDiscount: vi.fn(),
}));

const mac = { _id: 'p1', name: 'MacBook Air', price: 1000 };
const dell = { _id: 'p2', name: 'Dell XPS 13', price: 1500, listPrice: 2000, discountRate: 25 };

const row = (name) => screen.getByRole('checkbox', { name: `Select ${name}` }).closest('tr');
const rateField = () => screen.getByRole('textbox', { name: 'Discount (%)' });
const startButton = () => screen.getByRole('button', { name: 'Start discount' });
const endButton = () => screen.getByRole('button', { name: 'End discount' });

async function openPage() {
  render(<PriceManagementPage />);
  await screen.findByRole('table');
  return userEvent.setup();
}

describe('PriceManagementPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getPricedProducts.mockResolvedValue([mac, dell]);
  });

  test('shows the price before discount, the rate and what customers pay', async () => {
    await openPage();

    expect(screen.getByRole('textbox', { name: 'Price of Dell XPS 13' })).toHaveValue('2000');
    expect(within(row('Dell XPS 13')).getByText('25%')).toBeInTheDocument();
    expect(within(row('Dell XPS 13')).getByText('₺1.500,00')).toBeInTheDocument();
  });

  test('previews the new price of selected products only, and saves nothing yet', async () => {
    // Arrange
    const user = await openPage();

    // Act: 10% is taken from the list price (2000), not from the discounted price
    await user.click(screen.getByRole('checkbox', { name: 'Select Dell XPS 13' }));
    await user.type(rateField(), '10');

    // Assert
    expect(within(row('Dell XPS 13')).getByText('₺1.800,00')).toBeInTheDocument();
    expect(within(row('MacBook Air')).queryByText('₺900,00')).not.toBeInTheDocument();
    expect(applyDiscount).not.toHaveBeenCalled();
  });

  test('starts a discount for all selected products and shows the saved prices', async () => {
    // Arrange
    applyDiscount.mockResolvedValue({
      products: [
        { _id: 'p1', name: 'MacBook Air', listPrice: 1000, price: 800, discountRate: 20 },
        { _id: 'p2', name: 'Dell XPS 13', listPrice: 2000, price: 1600, discountRate: 20 },
      ],
      notified: 3,
    });
    const user = await openPage();

    // Act
    await user.click(screen.getByRole('checkbox', { name: 'Select all products' }));
    await user.type(rateField(), '20');
    await user.click(startButton());

    // Assert
    const [ids, rate] = applyDiscount.mock.calls[0];
    expect([...ids].sort()).toEqual(['p1', 'p2']);
    expect(rate).toBe(20);
    expect(await screen.findByRole('status')).toHaveTextContent(
      '20% discount started for 2 products. Customers emailed about their wish list: 3.',
    );
    expect(within(row('MacBook Air')).getByText('₺800,00')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Select MacBook Air' })).not.toBeChecked();
  });

  test('ends the discount of the selected products that have one', async () => {
    // Arrange
    applyDiscount.mockResolvedValue({
      products: [{ _id: 'p2', name: 'Dell XPS 13', listPrice: 2000, price: 2000, discountRate: 0 }],
      notified: 0,
    });
    const user = await openPage();

    // Act
    await user.click(screen.getByRole('checkbox', { name: 'Select all products' }));
    await user.click(endButton());

    // Assert
    expect(applyDiscount).toHaveBeenCalledExactlyOnceWith(['p2'], 0);
    expect(await screen.findByRole('status')).toHaveTextContent('The discount ended for 1 product.');
    expect(within(row('Dell XPS 13')).queryByText('25%')).not.toBeInTheDocument();
  });

  test('the buttons need a selection, and ending needs a discounted product', async () => {
    const user = await openPage();
    expect(startButton()).toBeDisabled();
    expect(endButton()).toBeDisabled();

    await user.click(screen.getByRole('checkbox', { name: 'Select MacBook Air' }));

    expect(startButton()).toBeEnabled();
    expect(endButton()).toBeDisabled();
  });

  test.each(['', '0', '95', 'abc'])('refuses the discount "%s" without a request', async (text) => {
    // Arrange
    const user = await openPage();
    await user.click(screen.getByRole('checkbox', { name: 'Select MacBook Air' }));
    if (text) await user.type(rateField(), text);

    // Act
    await user.click(startButton());

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a discount above 0 and up to 90 percent');
    expect(applyDiscount).not.toHaveBeenCalled();
  });

  test('keeps the selection when the discount could not be saved', async () => {
    // Arrange
    applyDiscount.mockRejectedValue(new Error('Could not reach the server'));
    const user = await openPage();
    await user.click(screen.getByRole('checkbox', { name: 'Select MacBook Air' }));
    await user.type(rateField(), '20');

    // Act
    await user.click(startButton());

    // Assert
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save the discount: Could not reach the server');
    expect(screen.getByRole('checkbox', { name: 'Select MacBook Air' })).toBeChecked();
    expect(rateField()).toHaveValue('20');
  });

  test('changes a price; a running discount stays', async () => {
    // Arrange
    setProductPrice.mockResolvedValue({ _id: 'p2', name: 'Dell XPS 13', listPrice: 2400, price: 1800, discountRate: 25 });
    const user = await openPage();
    const field = screen.getByRole('textbox', { name: 'Price of Dell XPS 13' });

    // Act
    await user.clear(field);
    await user.type(field, '2400');
    await user.click(screen.getByRole('button', { name: 'Save the price of Dell XPS 13' }));

    // Assert
    expect(setProductPrice).toHaveBeenCalledExactlyOnceWith('p2', 2400);
    expect(await screen.findByRole('status')).toHaveTextContent('The price of "Dell XPS 13" is now ₺1.800,00.');
    expect(field).toHaveValue('2400');
  });

  test('refuses an unclear price such as 1.200', async () => {
    // Arrange
    const user = await openPage();
    const field = screen.getByRole('textbox', { name: 'Price of MacBook Air' });

    // Act
    await user.clear(field);
    await user.type(field, '1.200');
    await user.click(screen.getByRole('button', { name: 'Save the price of MacBook Air' }));

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a price like 1200 or 1200.50');
    expect(setProductPrice).not.toHaveBeenCalled();
  });

  test('shows a load error with a retry button', async () => {
    // Arrange
    getPricedProducts.mockRejectedValueOnce(new Error('Could not reach the server'));
    render(<PriceManagementPage />);

    // Act
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    // Assert
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });
});

describe('the /admin/prices route', () => {
  function openRoute(role) {
    return render(
      <AuthContext.Provider value={{ user: { name: 'Sam', role }, loading: false, logout: vi.fn() }}>
        <MemoryRouter initialEntries={['/admin/prices']}>
          <App />
        </MemoryRouter>
      </AuthContext.Provider>,
    );
  }

  beforeEach(() => {
    getPricedProducts.mockResolvedValue([mac, dell]);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [] }));
    return () => vi.unstubAllGlobals();
  });

  test('a sales manager opens it from the manager menu', async () => {
    openRoute('sales_manager');

    expect(await screen.findByRole('heading', { name: 'Prices & discounts' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Prices & discounts' })).toHaveAttribute('href', '/admin/prices');
  });

  test.each(['product_manager', 'customer'])('a %s cannot open it', (role) => {
    openRoute(role);

    expect(screen.queryByRole('heading', { name: 'Prices & discounts' })).not.toBeInTheDocument();
  });
});
