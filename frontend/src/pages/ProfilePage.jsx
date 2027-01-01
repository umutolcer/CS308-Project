import { useAuth } from '../auth/authContext';

// Read-only. The user object comes from login or /api/auth/me, so no extra request is needed.
export default function ProfilePage() {
  const { user } = useAuth();

  // The route is wrapped in RequireRole, but never crash without a user
  if (!user) return null;

  return (
    <section className="profile">
      <div className="page-header">
        <h1>My profile</h1>
        <p>Your account details.</p>
      </div>

      <dl className="profile-details">
        <div className="profile-row">
          <dt>Name</dt>
          <dd>{user.name}</dd>
        </div>
        <div className="profile-row">
          <dt>Email</dt>
          <dd>{user.email}</dd>
        </div>
        <div className="profile-row">
          <dt>Home address</dt>
          <dd>{user.homeAddress}</dd>
        </div>
        <div className="profile-row">
          <dt>Tax ID</dt>
          {/* Accounts created before the tax ID existed have none */}
          <dd>{user.taxId || 'Not provided'}</dd>
        </div>
      </dl>
    </section>
  );
}