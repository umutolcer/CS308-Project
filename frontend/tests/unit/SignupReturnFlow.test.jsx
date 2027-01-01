import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import LoginPage from '../../src/pages/LoginPage';
import RegisterPage from '../../src/pages/RegisterPage';

const { loginMock } = vi.hoisted(() => ({ loginMock: vi.fn() }));

vi.mock('../../src/auth/authContext', () => ({
  useAuth: () => ({ login: loginMock }),
}));

// The guest was sent to the login page by the checkout (ProtectedRoute passes `from`)
const FROM_CHECKOUT = { pathname: '/login', state: { from: { pathname: '/checkout' } } };

function renderApp(entry) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/" element={<h1>Home page</h1>} />
        <Route path="/checkout" element={<h1>Checkout page</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function register(user, email) {
  await user.type(screen.getByLabelText('Name'), 'Ada Lovelace');
  await user.type(screen.getByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Home address'), '1 Main St');
  await user.type(screen.getByLabelText('Tax ID'), '1234567890');
  await user.type(screen.getByLabelText('Password'), 'longenough');
  await user.click(screen.getByRole('button', { name: 'Register' }));
}

describe('sign up during checkout', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, status: 201, json: async () => ({}) }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('the login page says why a guest coming from the checkout must log in', () => {
    renderApp(FROM_CHECKOUT);

    expect(screen.getByText('Log in to complete your purchase. Your cart is saved.')).toBeInTheDocument();
    expect(screen.queryByText('Welcome back. Enter your details to continue.')).not.toBeInTheDocument();
  });

  test('a normal visit to the login page keeps the welcome text and shows no notice', () => {
    renderApp('/login');

    expect(screen.getByText('Welcome back. Enter your details to continue.')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('a new customer signs up, logs in and lands back on the checkout', async () => {
    loginMock.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderApp(FROM_CHECKOUT);

    await user.click(screen.getByRole('link', { name: 'Create an account' }));
    expect(screen.getByRole('heading', { name: 'Create account' })).toBeInTheDocument();

    await register(user, 'ada@example.com');

    // Back on the login page: a confirmation, the purchase reason and the email already filled in
    expect(await screen.findByText('Your account was created. Log in to continue.')).toBeInTheDocument();
    expect(screen.getByText('Log in to complete your purchase. Your cart is saved.')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('ada@example.com');

    await user.type(screen.getByLabelText('Password'), 'longenough');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Checkout page')).toBeInTheDocument();
    expect(loginMock).toHaveBeenCalledWith('ada@example.com', 'longenough');
  });

  test('signing up without a checkout in progress goes home after logging in', async () => {
    loginMock.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderApp('/register');

    await register(user, 'ada@example.com');
    expect(await screen.findByText('Your account was created. Log in to continue.')).toBeInTheDocument();
    expect(screen.getByText('Welcome back. Enter your details to continue.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Password'), 'longenough');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Home page')).toBeInTheDocument();
  });

  test('the register page links back to the login page and keeps the checkout as the goal', async () => {
    loginMock.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderApp(FROM_CHECKOUT);

    await user.click(screen.getByRole('link', { name: 'Create an account' }));
    await user.click(screen.getByRole('link', { name: 'Log in' }));

    expect(screen.getByText('Log in to complete your purchase. Your cart is saved.')).toBeInTheDocument();
    expect(screen.queryByText('Your account was created. Log in to continue.')).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'longenough');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Checkout page')).toBeInTheDocument();
  });
});
