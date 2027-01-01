import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, test, vi } from 'vitest';

import Navbar from '../../src/components/Navbar';

const { authState } = vi.hoisted(() => ({ authState: { value: null } }));

vi.mock('../../src/auth/authContext', () => ({
  useAuth: () => authState.value,
}));

function renderNavbar() {
  return render(
    <MemoryRouter>
      <Navbar />
    </MemoryRouter>,
  );
}

describe('Navbar profile link', () => {
  test('logged-in customer: links to the profile page', () => {
    authState.value = { user: { name: 'Ada', role: 'customer' }, loading: false, logout: vi.fn() };
    renderNavbar();

    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile');
  });

  test.each(['product_manager', 'sales_manager', 'support_agent'])('%s: no Profile link', (role) => {
    authState.value = { user: { name: 'Pat', role }, loading: false, logout: vi.fn() };
    renderNavbar();

    expect(screen.queryByRole('link', { name: 'Profile' })).not.toBeInTheDocument();
  });

  test('visitor: no Profile link', () => {
    authState.value = { user: null, loading: false, logout: vi.fn() };
    renderNavbar();

    expect(screen.queryByRole('link', { name: 'Profile' })).not.toBeInTheDocument();
  });
});