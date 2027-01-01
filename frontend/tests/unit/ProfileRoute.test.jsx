import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, test, vi } from 'vitest';

import App from '../../src/App';

const { authState } = vi.hoisted(() => ({ authState: { value: null } }));

vi.mock('../../src/auth/authContext', () => ({
  useAuth: () => authState.value,
}));
vi.mock('../../src/cart/CartProvider', () => ({
  CartProvider: ({ children }) => children,
}));
vi.mock('../../src/cart/CartStatus', () => ({ default: () => null }));
vi.mock('../../src/cart/cartContext', () => ({
  useCart: () => ({ itemCount: 0 }),
}));
vi.mock('../../src/pages/ProfilePage', async () => {
  const { createElement } = await import('react');
  return { default: () => createElement('h1', null, 'Profile page') };
});
vi.mock('../../src/pages/HomePage', async () => {
  const { createElement } = await import('react');
  return { default: () => createElement('h1', null, 'Home page') };
});
vi.mock('../../src/pages/LoginPage', async () => {
  const { createElement } = await import('react');
  return { default: () => createElement('h1', null, 'Login page') };
});

function renderAt(user) {
  authState.value = { user, loading: false, sessionExpired: false, login: vi.fn(), logout: vi.fn() };
  return render(
    <MemoryRouter initialEntries={['/profile']}>
      <App />
    </MemoryRouter>,
  );
}

describe('/profile route', () => {
  test('customer sees the profile page', () => {
    renderAt({ name: 'Ada', role: 'customer' });

    expect(screen.getByRole('heading', { name: 'Profile page' })).toBeInTheDocument();
  });

  test('staff account is sent to the home page', () => {
    renderAt({ name: 'Pat', role: 'product_manager' });

    expect(screen.getByRole('heading', { name: 'Home page' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Profile page' })).not.toBeInTheDocument();
  });

  test('visitor is sent to the login page', () => {
    renderAt(null);

    expect(screen.getByRole('heading', { name: 'Login page' })).toBeInTheDocument();
  });
});