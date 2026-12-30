import { useState } from 'react';
import { useAuth } from '../auth/authContext';
import PasswordField from '../components/PasswordField';
import { Link, useLocation, useNavigate } from 'react-router';

// One message for wrong email and wrong password, so the form doesn't reveal which was wrong
const GENERIC_ERROR = 'Invalid email or password';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  // Guests sent here from a protected page (checkout) return to it after logging in.
  // The register page passes the same state on, so a new customer also comes back.
  const from = location.state?.from;
  const redirectTo = from?.pathname ?? '/';
  const fromCheckout = from?.pathname === '/checkout';
  const registered = location.state?.registered === true;
  const { login } = useAuth();
  const [values, setValues] = useState({
    email: typeof location.state?.email === 'string' ? location.state.email : '',
    password: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!values.email.trim() || !values.password) {
      setError('Enter your email and password');
      return;
    }

    setSubmitting(true);
    try {
      await login(values.email.trim(), values.password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.status === 401 ? GENERIC_ERROR : err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-page">
      <h1>Log in</h1>
      <p className="auth-subtitle">
        {fromCheckout
          ? 'Log in to complete your purchase. Your cart is saved.'
          : 'Welcome back. Enter your details to continue.'}
      </p>

      {registered && (
        <p className="auth-notice" role="status">
          Your account was created. Log in to continue.
        </p>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={handleChange}
          />
        </div>

        <PasswordField
          value={values.password}
          onChange={handleChange}
          autoComplete="current-password"
        />

        <p className="form-error" role={error ? 'alert' : undefined}>
          {error}
        </p>

        <button type="submit" disabled={submitting}>
          {submitting ? 'Logging in...' : 'Log in'}
        </button>
      </form>

      <p className="auth-switch">
        New here?{' '}
        <Link to="/register" state={from ? { from } : undefined}>
          Create an account
        </Link>
      </p>
    </section>
  );
}