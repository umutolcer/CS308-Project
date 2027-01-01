import { NavLink, Outlet } from 'react-router';

import { useAuth } from '../auth/authContext';
import RequireRole from '../auth/RequireRole';
import { ADMIN_ROLES, adminPagesFor } from './adminPages';

const ROLE_LABELS = {
  product_manager: 'Product manager',
  sales_manager: 'Sales manager',
};

function AdminSidebar() {
  const { user } = useAuth();
  const pages = adminPagesFor(user.role);

  return (
    <aside className="admin-sidebar">
      <p className="admin-sidebar-title">Manager area</p>
      <p className="admin-sidebar-role">{ROLE_LABELS[user.role]}</p>
      <nav aria-label="Manager area">
        <ul>
          {pages.map((page) => (
            <li key={page.path}>
              <NavLink to={`/admin/${page.path}`}>{page.label}</NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}

// The manager area: a sidebar with the pages of the logged-in role next to the
// open page. Customers go to the home page and visitors to the login page.
export default function AdminLayout() {
  return (
    <RequireRole roles={ADMIN_ROLES}>
      <div className="admin-layout">
        <AdminSidebar />
        <section className="admin-content">
          <Outlet />
        </section>
      </div>
    </RequireRole>
  );
}
