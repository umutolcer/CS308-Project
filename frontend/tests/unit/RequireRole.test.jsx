import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { describe, expect, test, vi } from 'vitest';

import RequireRole from '../../src/auth/RequireRole';

const { authState } = vi.hoisted(() => ({ authState: { value: null } }));

vi.mock('../../src/auth/authContext', () => ({
  useAuth: () => authState.value,
}));

// Shows where the login page would send the user back to
function LoginStub() {
  const { state } = useLocation();
  return (
    <>
      <h1>Login page</h1>
      <p>Back to {state?.from?.pathname}</p>
    </>
  );
}

function renderProtectedPage(auth) {
  authState.value = auth;
  return render(
    <MemoryRouter initialEntries={['/manager/deliveries']}>
      <Routes>
        <Route
          path="/manager/deliveries"
          element={
            <RequireRole roles={['product_manager']}>
              <h1>Delivery list</h1>
            </RequireRole>
          }
        />
        <Route path="/login" element={<LoginStub />} />
        <Route path="/" element={<h1>Home page</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('RequireRole', () => {
  test('shows the page to a user with an allowed role', () => {
    renderProtectedPage({ user: { role: 'product_manager' }, loading: false });

    expect(screen.getByRole('heading', { name: 'Delivery list' })).toBeInTheDocument();
  });

  test('redirects a logged-out visitor to the login page', () => {
    renderProtectedPage({ user: null, loading: false });

    expect(screen.getByRole('heading', { name: 'Login page' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Delivery list' })).not.toBeInTheDocument();
  });

  test('the login page knows which page the visitor wanted', () => {
    renderProtectedPage({ user: null, loading: false });

    expect(screen.getByText('Back to /manager/deliveries')).toBeInTheDocument();
  });

  test('redirects a customer to the home page', () => {
    renderProtectedPage({ user: { role: 'customer' }, loading: false });

    expect(screen.getByRole('heading', { name: 'Home page' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Delivery list' })).not.toBeInTheDocument();
  });

  test('redirects a sales manager away from a product manager page', () => {
    renderProtectedPage({ user: { role: 'sales_manager' }, loading: false });

    expect(screen.getByRole('heading', { name: 'Home page' })).toBeInTheDocument();
  });

  test('shows a loading message while the stored login is being checked', () => {
    renderProtectedPage({ user: null, loading: true });

    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    expect(screen.queryByRole('heading', { name: 'Login page' })).not.toBeInTheDocument();
  });

  test('allows any of several roles', () => {
    authState.value = { user: { role: 'sales_manager' }, loading: false };
    render(
      <MemoryRouter>
        <RequireRole roles={['product_manager', 'sales_manager']}>
          <h1>Manager page</h1>
        </RequireRole>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Manager page' })).toBeInTheDocument();
  });
});
