import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test, vi } from 'vitest';

import App from '../../src/App';
import { AuthContext } from '../../src/auth/authContext';

// Routing tests don't need data; keep every request pending
vi.mock('../../src/api/client', () => ({
  apiGet: vi.fn(() => new Promise(() => {})),
  apiPost: vi.fn(() => new Promise(() => {})),
  apiPut: vi.fn(() => new Promise(() => {})),
}));

test.each(['/login', '/register'])('%s sends a logged-in user to the home page', (path) => {
  const auth = { user: { _id: 'u1', name: 'Ada' }, loading: false, login: vi.fn(), logout: vi.fn() };
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </AuthContext.Provider>,
  );

  expect(screen.getByRole('heading', { name: 'Products' })).toBeInTheDocument();
});
