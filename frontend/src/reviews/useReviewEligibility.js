import { useEffect, useState } from 'react';

import { getReviewEligibility } from '../api/reviews';
import { useAuth } from '../auth/authContext';

const NOT_ALLOWED = { canRate: false, canComment: false };

export function useReviewEligibility(productId) {
  const { user } = useAuth();
  const loggedIn = Boolean(user);
  const [eligibility, setEligibility] = useState(NOT_ALLOWED);

  useEffect(() => {
    // Guests can never rate or comment, so nothing is requested
    if (!loggedIn) {
      setEligibility(NOT_ALLOWED);
      return undefined;
    }

    let cancelled = false;
    getReviewEligibility(productId)
      .then((result) => {
        if (cancelled) return;
        setEligibility({
          canRate: Boolean(result?.canRate),
          canComment: Boolean(result?.canComment),
        });
      })
      .catch(() => {
        if (!cancelled) setEligibility(NOT_ALLOWED);
      });

    return () => {
      cancelled = true;
    };
  }, [loggedIn, productId]);

  return eligibility;
}