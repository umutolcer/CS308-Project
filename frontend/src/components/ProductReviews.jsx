import { useEffect, useState } from 'react';

import { getComments, submitRating } from '../api/reviews';
import { useReviewEligibility } from '../reviews/useReviewEligibility';
import CommentList from './CommentList';
import StarRating from './StarRating';
import CommentForm from './CommentForm';

export default function ProductReviews({ productId, productName, onRated }) {
  const { canRate, canComment } = useReviewEligibility(productId);
  const [ratingStatus, setRatingStatus] = useState({ type: 'idle' });
  const [comments, setComments] = useState({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setComments({ status: 'loading' });

    getComments(productId)
      .then((list) => {
        if (!cancelled) {
          setComments({ status: 'ready', list });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setComments({ status: 'error', message: err.message });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [productId]);

  const handleRate = async (value) => {
    setRatingStatus({ type: 'saving' });

    try {
      await submitRating(productId, value);
      setRatingStatus({ type: 'done', value });
      onRated?.();
    } catch (err) {
      setRatingStatus({
        type: 'error',
        message:
          err.status === 401
            ? 'Your session has expired. Please log in again.'
            : err.message,
      });
    }
  };

  return (
    <section className="reviews">
      <h2>Reviews</h2>

      {canRate && (
        <div className="reviews-block">
          <h3>Rate this product</h3>
          <StarRating
            productName={productName}
            disabled={ratingStatus.type === 'saving'}
            onRate={handleRate}
          />
          <p
            className={
              ratingStatus.type === 'error' ? 'field-error' : 'rating-note'
            }
            role={ratingStatus.type === 'error' ? 'alert' : undefined}
          >
            {ratingStatus.type === 'done' &&
              `Thanks! You rated this product ${ratingStatus.value} out of 5.`}
            {ratingStatus.type === 'error' && ratingStatus.message}
          </p>
        </div>
      )}

      {canComment && (
        <div className="reviews-block">
          <h3>Leave a comment</h3>
          <CommentForm productId={productId} />
        </div>
      )}

      <div className="reviews-block">
        <h3>Comments</h3>

        {comments.status === 'loading' && (
          <div className="status-message" role="status">
            <span className="spinner" aria-hidden="true" />
            <p>Loading comments...</p>
          </div>
        )}

        {comments.status === 'error' && (
          <p className="field-error" role="alert">
            {comments.message}
          </p>
        )}

        {comments.status === 'ready' && (
          <CommentList comments={comments.list} />
        )}
      </div>
    </section>
  );
}