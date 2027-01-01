import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { addToWishlist, getWishlist, removeFromWishlist } from '../../src/api/wishlist';
import { AuthContext } from '../../src/auth/authContext';
import { WishlistProvider } from '../../src/wishlist/WishlistProvider';
import { useWishlist } from '../../src/wishlist/wishlistContext';

vi.mock('../../src/api/wishlist', () => ({
  getWishlist: vi.fn(),
  addToWishlist: vi.fn(),
  removeFromWishlist: vi.fn(),
}));

const ada = { id: 'u1', role: 'customer' };
const bob = { id: 'u2', role: 'customer' };
const mac = { _id: 'p1', name: 'MacBook Air', price: 44999, quantityInStock: 12 };
const savedDell = { productId: 'p2', name: 'Dell XPS 13', price: 52999, quantityInStock: 3 };

// Shows what the provider shares, and toggles the MacBook
function Probe() {
  const { items, status, errorMessage, toggle, reload } = useWishlist();
  return (
    <>
      <p data-testid="status">{status}</p>
      <p data-testid="names">{items.map((item) => item.name).join(', ')}</p>
      <p data-testid="error">{errorMessage}</p>
      <button type="button" onClick={() => toggle(mac).catch(() => {})}>Toggle</button>
      <button type="button" onClick={reload}>Reload</button>
    </>
  );
}

const tree = (user) => (
  <AuthContext.Provider value={{ user, loading: false }}>
    <WishlistProvider>
      <Probe />
    </WishlistProvider>
  </AuthContext.Provider>
);

const names = () => screen.getByTestId('names').textContent;
const status = () => screen.getByTestId('status').textContent;

describe('WishlistProvider', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getWishlist.mockResolvedValue([savedDell]);
    addToWishlist.mockResolvedValue({});
    removeFromWishlist.mockResolvedValue({});
  });

  test.each([
    ['a guest', null],
    ['a sales manager', { id: 's1', role: 'sales_manager' }],
  ])('%s has no wish list, so nothing is requested', (_name, user) => {
    render(tree(user));

    expect(getWishlist).not.toHaveBeenCalled();
    expect(names()).toBe('');
  });

  test('loads the saved products of a customer', async () => {
    render(tree(ada));

    expect(status()).toBe('loading');
    await waitFor(() => expect(names()).toBe('Dell XPS 13'));
    expect(status()).toBe('ready');
  });

  test('adds a product at the top and removes it again', async () => {
    // Arrange
    const user = userEvent.setup();
    render(tree(ada));
    await waitFor(() => expect(status()).toBe('ready'));

    // Act & Assert
    await user.click(screen.getByRole('button', { name: 'Toggle' }));
    expect(addToWishlist).toHaveBeenCalledWith('p1');
    expect(names()).toBe('MacBook Air, Dell XPS 13');

    await user.click(screen.getByRole('button', { name: 'Toggle' }));
    expect(removeFromWishlist).toHaveBeenCalledWith('p1');
    expect(names()).toBe('Dell XPS 13');
  });

  test('keeps the list unchanged when the server refuses the change', async () => {
    // Arrange
    addToWishlist.mockRejectedValue(new Error('Product not found'));
    const user = userEvent.setup();
    render(tree(ada));
    await waitFor(() => expect(status()).toBe('ready'));

    // Act
    await user.click(screen.getByRole('button', { name: 'Toggle' }));

    // Assert
    expect(names()).toBe('Dell XPS 13');
  });

  test('shows a load error and loads again on request', async () => {
    // Arrange
    getWishlist.mockRejectedValueOnce(new Error('Could not reach the server'));
    const user = userEvent.setup();
    render(tree(ada));
    await waitFor(() => expect(status()).toBe('error'));
    expect(screen.getByTestId('error')).toHaveTextContent('Could not reach the server');

    // Act
    await user.click(screen.getByRole('button', { name: 'Reload' }));

    // Assert
    await waitFor(() => expect(names()).toBe('Dell XPS 13'));
    expect(status()).toBe('ready');
  });

  test('an old answer does not undo a change that was saved meanwhile', async () => {
    // Arrange: a refresh is still running when the product is added
    const user = userEvent.setup();
    render(tree(ada));
    await waitFor(() => expect(status()).toBe('ready'));
    let answerOldRequest;
    getWishlist.mockReturnValueOnce(new Promise((resolve) => { answerOldRequest = resolve; }));
    getWishlist.mockResolvedValue([{ ...savedDell, productId: 'p1', name: 'MacBook Air' }, savedDell]);
    await user.click(screen.getByRole('button', { name: 'Reload' }));
    await user.click(screen.getByRole('button', { name: 'Toggle' }));

    // Act
    await act(async () => answerOldRequest([savedDell]));

    // Assert
    expect(names()).toBe('MacBook Air, Dell XPS 13');
  });

  test('another account never sees the list of the previous one', async () => {
    // Arrange
    const { rerender } = render(tree(ada));
    await waitFor(() => expect(names()).toBe('Dell XPS 13'));
    getWishlist.mockResolvedValue([]);

    // Act
    rerender(tree(bob));

    // Assert
    expect(names()).toBe('');
    await waitFor(() => expect(status()).toBe('ready'));
    expect(names()).toBe('');
  });
});
