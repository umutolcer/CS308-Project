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

describe('Navbar categories link', () => {
  test('product manager: links to the categories page', () => {
    authState.value = { user: { name: 'Pat', role: 'product_manager' }, loading: false, logout: vi.fn() };
    renderNavbar();

    expect(screen.getByRole('link', { name: 'Categories' })).toHaveAttribute('href', '/manager/categories');
  });

  test.each(['customer', 'sales_manager', 'support_agent'])('%s: no Categories link', (role) => {
    authState.value = { user: { name: 'Sam', role }, loading: false, logout: vi.fn() };
    renderNavbar();

    expect(screen.queryByRole('link', { name: 'Categories' })).not.toBeInTheDocument();
  });

  test('visitor: no Categories link', () => {
    authState.value = { user: null, loading: false, logout: vi.fn() };
    renderNavbar();

    expect(screen.queryByRole('link', { name: 'Categories' })).not.toBeInTheDocument();
  });
});