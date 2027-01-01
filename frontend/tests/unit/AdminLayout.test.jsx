import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, test, vi } from 'vitest';

import AdminHome from '../../src/admin/AdminHome';
import AdminLayout from '../../src/admin/AdminLayout';
import AdminPage from '../../src/admin/AdminPage';

const { authState } = vi.hoisted(() => ({ authState: { value: null } }));

vi.mock('../../src/auth/authContext', () => ({
  useAuth: () => authState.value,
}));

// The manager area with stub pages, so these tests never call the API
function renderAdmin(path, user) {
  authState.value = { user, loading: false };
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminHome />} />
          <Route
            path="deliveries"
            element={
              <AdminPage path="deliveries">
                <h1>Delivery list</h1>
              </AdminPage>
            }
          />
          <Route
            path="comments"
            element={
              <AdminPage path="comments">
                <h1>Comment approval</h1>
              </AdminPage>
            }
          />
          <Route
            path="prices"
            element={
              <AdminPage path="prices">
                <h1>Prices page</h1>
              </AdminPage>
            }
          />
        </Route>
        <Route path="/" element={<h1>Home page</h1>} />
        <Route path="/login" element={<h1>Login page</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

const productManager = { name: 'Pat', role: 'product_manager' };
const salesManager = { name: 'Sam', role: 'sales_manager' };

describe('Manager area', () => {
  test('a product manager sees the Deliveries and Comments links in the sidebar', () => {
    // Arrange & Act
    renderAdmin('/admin/deliveries', productManager);

    // Assert
    const menu = screen.getByRole('navigation', { name: 'Manager area' });
    expect(within(menu).getByRole('link', { name: 'Deliveries' })).toHaveAttribute('href', '/admin/deliveries');
    expect(within(menu).getByRole('link', { name: 'Comments' })).toHaveAttribute('href', '/admin/comments');
    expect(screen.getByText('Product manager')).toBeInTheDocument();
  });

  test('the open page is shown next to the sidebar and its link is marked active', () => {
    // Arrange & Act
    renderAdmin('/admin/comments', productManager);

    // Assert
    expect(screen.getByRole('heading', { name: 'Comment approval' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Comments' })).toHaveClass('active');
    expect(screen.getByRole('link', { name: 'Deliveries' })).not.toHaveClass('active');
  });

  test('/admin opens the first page of a product manager', () => {
    // Arrange & Act
    renderAdmin('/admin', productManager);

    // Assert
    expect(screen.getByRole('heading', { name: 'Delivery list' })).toBeInTheDocument();
  });

  test('/admin opens the prices page for a sales manager, without the product manager pages', () => {
    // Arrange & Act
    renderAdmin('/admin', salesManager);

    // Assert
    expect(screen.getByRole('heading', { name: 'Prices page' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Deliveries' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Comments' })).not.toBeInTheDocument();
  });

  test('a sales manager who types the address of a product manager page goes to the home page', () => {
    // Arrange & Act
    renderAdmin('/admin/deliveries', salesManager);

    // Assert
    expect(screen.getByRole('heading', { name: 'Home page' })).toBeInTheDocument();
  });

  test.each(['customer', 'support_agent'])('a %s cannot open the manager area', (role) => {
    // Arrange & Act
    renderAdmin('/admin', { name: 'Ada', role });

    // Assert
    expect(screen.getByRole('heading', { name: 'Home page' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Manager area' })).not.toBeInTheDocument();
  });

  test('a logged-out visitor goes to the login page', () => {
    // Arrange & Act
    renderAdmin('/admin/comments', null);

    // Assert
    expect(screen.getByRole('heading', { name: 'Login page' })).toBeInTheDocument();
  });
});
