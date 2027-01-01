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

describe('Navbar invoices link', () => {
  test('sales manager: links to the invoices page', () => {
    authState.value = { user: { name: 'Sam', role: 'sales_manager' }, loading: false, logout: vi.fn() };
    renderNavbar();

    expect(screen.getByRole('link', { name: 'Invoices' })).toHaveAttribute('href', '/manager/invoices');
  });

  test.each(['customer', 'product_manager', 'support_agent'])('%s: no Invoices link', (role) => {
    authState.value = { user: { name: 'Pat', role }, loading: false, logout: vi.fn() };
    renderNavbar();

    expect(screen.queryByRole('link', { name: 'Invoices' })).not.toBeInTheDocument();
  });

  test('visitor: no Invoices link', () => {
    authState.value = { user: null, loading: false, logout: vi.fn() };
    renderNavbar();

    expect(screen.queryByRole('link', { name: 'Invoices' })).not.toBeInTheDocument();
  });
});