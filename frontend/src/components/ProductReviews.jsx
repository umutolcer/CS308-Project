import { useState } from 'react';

import { submitRating } from '../api/reviews';
import { useReviewEligibility } from '../reviews/useReviewEligibility';
import StarRating from './StarRating';

export default function ProductReviews({ productId, productName, onRated }) {
  const { canRate } = useReviewEligibility(productId);
  const [status, setStatus] = useState({ type: 'idle' });

  // Only customers who can rate see the stars
  if (!canRate) return null;

  const handleRate = async (value) => {
    setStatus({ type: 'saving' });
    try {
      await submitRating(productId, value);
      setStatus({ type: 'done', value });
      onRated?.();
    } catch (err) {
      setStatus({
        type: 'error',
        message: err.status === 401 ? 'Your session has expired. Please log in again.' : err.message,
      });
    }
  };

  return (
    <section className="reviews">
      <h2>Rate this product</h2>
      <StarRating
        productName={productName}
        disabled={status.type === 'saving'}
        onRate={handleRate}
      />
      <p
        className={status.type === 'error' ? 'field-error' : 'rating-note'}
        role={status.type === 'error' ? 'alert' : undefined}
      >
        {status.type === 'done' && `Thanks! You rated this product ${status.value} out of 5.`}
        {status.type === 'error' && status.message}
      </p>
    </section>
  );
}