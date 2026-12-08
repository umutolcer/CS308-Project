import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { describe, expect, test, vi } from 'vitest';

import GuestOnly from '../../src/auth/GuestOnly';

const { authState } = vi.hoisted(() => ({ authState: { value: null } }));

vi.mock('../../src/auth/authContext', () => ({
  useAuth: () => authState.value,
}));

function CheckoutStub() {
  return <h1>Checkout {useLocation().search}</h1>;
}

function renderLogin(auth, state) {
  authState.value = auth;
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/login', state }]}>
      <Routes>
        <Route path="/login" element={<GuestOnly><h1>Login form</h1></GuestOnly>} />
        <Route path="/" element={<h1>Home page</h1>} />
        <Route path="/checkout" element={<CheckoutStub />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('GuestOnly', () => {
  test('shows the page to a guest', () => {
    renderLogin({ user: null, loading: false });

    expect(screen.getByRole('heading', { name: 'Login form' })).toBeInTheDocument();
  });

  test('sends a logged-in user to the home page', () => {
    renderLogin({ user: { name: 'Ada' }, loading: false });

    expect(screen.getByRole('heading', { name: 'Home page' })).toBeInTheDocument();
  });

  test('sends a logged-in user back to the page that asked for the login', () => {
    renderLogin({ user: { name: 'Ada' }, loading: false }, { from: { pathname: '/checkout', search: '?step=2' } });

    expect(screen.getByRole('heading', { name: 'Checkout ?step=2' })).toBeInTheDocument();
  });

  test('waits while a stored login is being checked', () => {
    renderLogin({ user: null, loading: true });

    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    expect(screen.queryByRole('heading', { name: 'Login form' })).not.toBeInTheDocument();
  });
});
