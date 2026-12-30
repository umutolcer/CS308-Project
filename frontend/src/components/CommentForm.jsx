import { useState } from 'react';

import { submitComment } from '../api/reviews';

const MAX_LENGTH = 1000;

export default function CommentForm({ productId }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSent(false);

    const value = text.trim();
    if (!value) {
      setError('Write a comment before sending');
      return;
    }
    setError('');

    setSubmitting(true);
    try {
      await submitComment(productId, value);
      setText('');
      setSent(true);
    } catch (err) {
      setError(
        err.status === 401 ? 'Your session has expired. Please log in again.' : err.message,
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="comment-form" onSubmit={handleSubmit} noValidate>
      <label htmlFor="comment">Your comment</label>
      <textarea
        id="comment"
        name="comment"
        rows="4"
        maxLength={MAX_LENGTH}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-invalid={Boolean(error)}
      />
      <p className="field-error" role={error ? 'alert' : undefined}>
        {error}
      </p>
      {sent && (
        <p className="comment-notice" role="status">
          Thank you! Your comment is waiting for approval.
        </p>
      )}
      <button type="submit" className="button" disabled={submitting}>
        {submitting ? 'Sending...' : 'Send comment'}
      </button>
    </form>
  );
}