import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { expect, test, vi } from 'vitest';

import { AuthContext } from '../../src/auth/authContext';
import LoginPage from '../../src/pages/LoginPage';

async function logInFrom(state) {
  const login = vi.fn().mockResolvedValue();
  render(
    <AuthContext.Provider value={{ user: null, loading: false, login, logout: vi.fn() }}>
      <MemoryRouter initialEntries={[{ pathname: '/login', state }]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<h1>Home page</h1>} />
          <Route path="/manager/comments" element={<h1>Comments page</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Email'), 'pm@store.test');
  await user.type(screen.getByLabelText('Password'), 'long-enough-1');
  await user.click(screen.getByRole('button', { name: 'Log in' }));
}

test('goes back to the protected page that sent the user to login', async () => {
  await logInFrom({ from: { pathname: '/manager/comments' } });

  expect(await screen.findByRole('heading', { name: 'Comments page' })).toBeInTheDocument();
});

test('goes to the home page when the user opened login directly', async () => {
  await logInFrom(undefined);

  expect(await screen.findByRole('heading', { name: 'Home page' })).toBeInTheDocument();
});
