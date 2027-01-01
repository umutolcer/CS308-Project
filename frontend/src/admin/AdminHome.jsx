import { Navigate } from 'react-router';

import { useAuth } from '../auth/authContext';
import { adminPagesFor } from './adminPages';

// /admin opens the first page of the role. A role without pages yet sees a short note.
export default function AdminHome() {
  const { user } = useAuth();
  const [firstPage] = adminPagesFor(user.role);

  if (firstPage) {
    return <Navigate to={`/admin/${firstPage.path}`} replace />;
  }

  return (
    <div className="page-header">
      <h1>Manager area</h1>
      <p>Your pages will be listed in the menu on the left.</p>
    </div>
  );
}
