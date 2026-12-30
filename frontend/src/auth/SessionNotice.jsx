import { Link, useLocation } from 'react-router';

import { useAuth } from './authContext';

// Tells the user why they were logged out and brings them back to the same page
export default function SessionNotice() {
  const { sessionExpired } = useAuth();
  const location = useLocation();

  // The login page is where the notice leads, so it is not needed there
  if (!sessionExpired || location.pathname === '/login') return null;

  return (
    <div role="alert" className="session-notice">
      Your session has expired. <Link to="/login" state={{ from: location }}>Log in again</Link>
    </div>
  );
}
