import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <section className="status-message status-empty">
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist.</p>
      <Link to="/" className="button">Back to home</Link>
    </section>
  );
}
