import { Navigate, useLocation } from 'react-router';

import { useAuth } from './authContext';

// Wraps pages that only make sense while logged out (login and register).
// A logged-in user goes back to the page that sent them here, or to the home page.
export default function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // A stored token is still being checked; wait, so the form does not flash
  if (loading) {
    return (
      <p role="status" className="status-message">
        <span className="spinner" aria-hidden="true" />
        Loading…
      </p>
    );
  }

  if (user) {
    const from = location.state?.from;
    return <Navigate to={from ? `${from.pathname}${from.search ?? ''}` : '/'} replace />;
  }

  return children;
}
