import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import App from '../../src/App';
import { getWishlist, removeFromWishlist } from '../../src/api/wishlist';
import { AuthContext } from '../../src/auth/authContext';
import { WishlistProvider } from '../../src/wishlist/WishlistProvider';

vi.mock('../../src/api/wishlist', () => ({
  getWishlist: vi.fn(),
  addToWishlist: vi.fn(),
  removeFromWishlist: vi.fn(),
}));
vi.mock('../../src/api/cart', () => ({
  getSavedCart: vi.fn().mockResolvedValue({ items: [] }),
  mergeGuestCart: vi.fn(),
  saveUserCart: vi.fn(),
}));
vi.mock('../../src/api/products', () => ({
  getProducts: vi.fn().mockResolvedValue([]),
  getCategories: vi.fn().mockResolvedValue([]),
  getProductById: vi.fn(),
}));

const customer = { id: 'u1', name: 'Ada', role: 'customer' };
const items = [
  { productId: 'p1', name: 'MacBook Air', price: 44999, quantityInStock: 12 },
  { productId: 'p2', name: 'Dell XPS 13', price: 52999, quantityInStock: 0 },
];

function renderApp(user) {
  return render(
    <AuthContext.Provider value={{ user, loading: false, logout: vi.fn() }}>
      <WishlistProvider>
        <MemoryRouter initialEntries={['/wishlist']}>
          <App />
        </MemoryRouter>
      </WishlistProvider>
    </AuthContext.Provider>,
  );
}

describe('WishlistPage', () => {
  beforeEach(() => {
    localStorage.clear();
    getWishlist.mockReset().mockResolvedValue(items);
    removeFromWishlist.mockReset().mockResolvedValue({});
  });

  test('shows the saved products with price, stock and a link to the product', async () => {
    renderApp(customer);

    expect(await screen.findByRole('heading', { name: 'MacBook Air' })).toBeInTheDocument();
    expect(screen.getByText('₺44.999,00')).toBeInTheDocument();
    expect(screen.getByText('Out of stock')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /MacBook Air/ })).toHaveAttribute('href', '/products/p1');
  });

  test('the navbar links to the page', () => {
    renderApp(customer);

    expect(screen.getByRole('link', { name: 'Wish list' })).toHaveAttribute('href', '/wishlist');
  });

  test('clicking the heart removes the product from the page', async () => {
    // Arrange
    renderApp(customer);
    const heart = await screen.findByRole('button', { name: 'Wish list: MacBook Air' });

    // Act
    await userEvent.click(heart);

    // Assert
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'MacBook Air' })).not.toBeInTheDocument());
    expect(removeFromWishlist).toHaveBeenCalledWith('p1');
    expect(screen.getByRole('heading', { name: 'Dell XPS 13' })).toBeInTheDocument();
  });

  test('tells the customer when the list is empty', async () => {
    getWishlist.mockResolvedValue([]);
    renderApp(customer);

    expect(await screen.findByText(/Your wish list is empty/)).toBeInTheDocument();
  });

  test('shows an error with a retry button', async () => {
    // Arrange
    getWishlist.mockRejectedValueOnce(new Error('Could not reach the server'));
    renderApp(customer);

    // Act
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    // Assert
    expect(await screen.findByRole('heading', { name: 'MacBook Air' })).toBeInTheDocument();
  });

  test('a guest is sent to the login page', () => {
    renderApp(null);

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Wish list' })).not.toBeInTheDocument();
  });

  test('a sales manager is sent to the home page', () => {
    renderApp({ id: 's1', name: 'Pat', role: 'sales_manager' });

    expect(screen.queryByRole('heading', { name: 'Wish list' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Wish list' })).not.toBeInTheDocument();
  });
});
