import RequireRole from '../auth/RequireRole';
import { rolesForAdminPage } from './adminPages';

// Guards one manager page with the roles listed for it in adminPages.js, so a
// sales manager cannot open a product manager page by typing its address.
export default function AdminPage({ path, children }) {
  return <RequireRole roles={rolesForAdminPage(path)}>{children}</RequireRole>;
}
