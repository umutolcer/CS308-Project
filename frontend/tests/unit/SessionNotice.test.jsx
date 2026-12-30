import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { describe, expect, test, vi } from 'vitest';

import SessionNotice from '../../src/auth/SessionNotice';

const { authState } = vi.hoisted(() => ({ authState: { value: null } }));

vi.mock('../../src/auth/authContext', () => ({
  useAuth: () => authState.value,
}));

function LoginStub() {
  return <h1>Login, back to {useLocation().state?.from?.pathname}</h1>;
}

function renderAt(path, sessionExpired) {
  authState.value = { sessionExpired };
  return render(
    <MemoryRouter initialEntries={[path]}>
      <SessionNotice />
      <Routes>
        <Route path="/login" element={<LoginStub />} />
        <Route path="*" element={<h1>Page</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('SessionNotice', () => {
  test('shows nothing while the session is valid', () => {
    renderAt('/cart', false);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('asks the user to log in again and remembers the page', async () => {
    renderAt('/cart', true);

    expect(screen.getByRole('alert')).toHaveTextContent('Your session has expired.');
    await userEvent.click(screen.getByRole('link', { name: 'Log in again' }));

    expect(screen.getByRole('heading', { name: 'Login, back to /cart' })).toBeInTheDocument();
  });

  test('is hidden on the login page', () => {
    renderAt('/login', true);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
