import { Navigate, useLocation } from 'react-router';

import { useAuth } from './authContext';

// Wraps a page that only some roles may open, e.g. the product manager pages.
// Logged-out visitors go to the login page and logged-in users with another role
// go to the home page. The backend checks the role again on every request.
export default function RequireRole({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // A stored token is still being checked, so the role is not known yet
  if (loading) {
    return (
      <p role="status" className="status-message">
        <span className="spinner" aria-hidden="true" />
        Loading…
      </p>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}
