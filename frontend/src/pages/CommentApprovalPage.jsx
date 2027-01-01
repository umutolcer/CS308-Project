import { useEffect, useState } from 'react';

import { getPendingComments, reviewComment } from '../api/comments';

const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : dateFormatter.format(date);
}

function CommentCard({ comment, saving, error, onReview }) {
  // The product or the account may have been deleted after the comment was written
  const productName = comment.product?.name ?? 'Deleted product';
  const authorName = comment.user?.name ?? 'Deleted account';

  return (
    <li className="comment-card">
      <h2 className="comment-card-title">{productName}</h2>
      <p className="comment-card-meta">
        {authorName} · {formatDate(comment.createdAt)}
      </p>
      {/* React escapes the text, so HTML inside a comment is shown and never run */}
      <p className="comment-card-text">{comment.text}</p>

      <div className="comment-card-actions">
        <button
          type="button"
          className="button"
          disabled={saving}
          aria-label={`Approve comment by ${authorName} on ${productName}`}
          onClick={() => onReview(comment._id, 'approved')}
        >
          Approve
        </button>
        <button
          type="button"
          className="button button-reject"
          disabled={saving}
          aria-label={`Reject comment by ${authorName} on ${productName}`}
          onClick={() => onReview(comment._id, 'rejected')}
        >
          Reject
        </button>
      </div>
      {error && <p role="alert" className="status-error">{error}</p>}
    </li>
  );
}

export default function CommentApprovalPage() {
  const [comments, setComments] = useState([]);
  const [status, setStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadCount, setReloadCount] = useState(0);
  const [savingIds, setSavingIds] = useState({});
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let cancelled = false;

    getPendingComments()
      .then((list) => {
        if (cancelled) return;
        setComments(list);
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMessage(err.message);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [reloadCount]);

  function handleRetry() {
    setStatus('loading');
    setReloadCount((count) => count + 1);
  }

  function removeComment(id, message) {
    setComments((current) => current.filter((comment) => comment._id !== id));
    setNotice(message);
  }

  async function handleReview(id, decision) {
    setSavingIds((current) => ({ ...current, [id]: true }));
    setErrors((current) => ({ ...current, [id]: '' }));
    setNotice('');

    try {
      await reviewComment(id, decision);
      removeComment(id, decision === 'approved' ? 'Comment approved.' : 'Comment rejected.');
    } catch (err) {
      // Another product manager was faster (409) or the comment is gone (404)
      if (err.status === 409 || err.status === 404) {
        removeComment(id, err.message);
      } else {
        setErrors((current) => ({ ...current, [id]: `Could not save: ${err.message}` }));
      }
    } finally {
      setSavingIds((current) => ({ ...current, [id]: false }));
    }
  }

  return (
    <section className="comment-approval">
      <div className="page-header">
        <h1>Comments</h1>
        <p>Customers only see a comment after you approve it.</p>
      </div>

      {notice && <p role="status" className="comment-notice">{notice}</p>}

      {status === 'loading' && (
        <p role="status" className="status-message">
          <span className="spinner" aria-hidden="true" />
          Loading comments…
        </p>
      )}

      {status === 'error' && (
        <div role="alert" className="status-message status-error">
          <p>Could not load comments: {errorMessage}</p>
          <button type="button" className="button" onClick={handleRetry}>
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && comments.length === 0 && (
        <p className="status-message status-empty">No comments are waiting for approval.</p>
      )}

      {status === 'ready' && comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((comment) => (
            <CommentCard
              key={comment._id}
              comment={comment}
              saving={Boolean(savingIds[comment._id])}
              error={errors[comment._id]}
              onReview={handleReview}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
