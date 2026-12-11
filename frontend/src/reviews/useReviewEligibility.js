import { useAuth } from '../auth/authContext';

// There is no eligibility endpoint: POST /ratings is only open to customers,
// and the backend answers with an error when the purchase condition is not met.
// Comments have no backend route yet, so canComment stays false.
export function useReviewEligibility() {
  const { user } = useAuth();
  return { canRate: user?.role === 'customer', canComment: false };
}