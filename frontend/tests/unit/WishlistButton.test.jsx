import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { AuthContext } from '../../src/auth/authContext';
import ProductCard from '../../src/components/ProductCard';
import WishlistButton from '../../src/components/WishlistButton';
import { WishlistContext } from '../../src/wishlist/wishlistContext';

const product = { _id: 'p1', name: 'MacBook Air', price: 44999, quantityInStock: 12 };
const customer = { id: 'u1', role: 'customer' };

function LoginProbe() {
  return <h1>Login page, back to {useLocation().state?.from?.pathname}</h1>;
}

describe('WishlistButton', () => {
  let toggle;

  beforeEach(() => {
    toggle = vi.fn().mockResolvedValue(undefined);
  });

  function renderButton({ user = customer, saved = false, status = 'ready', children } = {}) {
    return render(
      <AuthContext.Provider value={{ user, loading: false }}>
        <WishlistContext.Provider value={{ status, isSaved: () => saved, toggle }}>
          <MemoryRouter initialEntries={['/products/p1']}>
            <Routes>
              <Route path="/products/:id" element={children ?? <WishlistButton product={product} />} />
              <Route path="/login" element={<LoginProbe />} />
            </Routes>
          </MemoryRouter>
        </WishlistContext.Provider>
      </AuthContext.Provider>,
    );
  }

  const heart = () => screen.getByRole('button', { name: 'Wish list: MacBook Air' });

  test.each([[true, 'true'], [false, 'false']])('saved %s is shown as pressed %s', (saved, pressed) => {
    renderButton({ saved });

    expect(heart()).toHaveAttribute('aria-pressed', pressed);
  });

  test('a customer saves the product with one click', async () => {
    // Arrange
    renderButton();

    // Act
    await userEvent.click(heart());

    // Assert
    expect(toggle).toHaveBeenCalledExactlyOnceWith(product);
  });

  test('is disabled while the change is being saved, so a double click sends one request', async () => {
    // Arrange
    toggle.mockReturnValue(new Promise(() => {}));
    renderButton();

    // Act
    await userEvent.dblClick(heart());

    // Assert
    expect(toggle).toHaveBeenCalledTimes(1);
    expect(heart()).toBeDisabled();
  });

  test('is disabled while the wish list is loading', () => {
    renderButton({ status: 'loading' });

    expect(heart()).toBeDisabled();
  });

  test('a guest is sent to the login page and can come back', async () => {
    // Arrange
    renderButton({ user: null });

    // Act
    await userEvent.click(heart());

    // Assert
    expect(screen.getByRole('heading', { name: 'Login page, back to /products/p1' })).toBeInTheDocument();
    expect(toggle).not.toHaveBeenCalled();
  });

  test('staff accounts see no heart', () => {
    renderButton({ user: { role: 'product_manager' } });

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('shows an error and can be clicked again', async () => {
    // Arrange
    toggle.mockRejectedValue(new Error('Could not reach the server'));
    renderButton();

    // Act
    await userEvent.click(heart());

    // Assert
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not update your wish list: Could not reach the server',
    );
    expect(heart()).toBeEnabled();
  });

  test('on a product card the heart is outside the link', () => {
    renderButton({ children: <ProductCard product={product} /> });

    expect(screen.getByRole('link')).not.toContainElement(heart());
  });
});
