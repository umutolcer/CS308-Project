import { useAuth } from '../auth/authContext';

// Only customers can rate or comment.
// The backend enforces purchase eligibility when submitting a rating.
export function useReviewEligibility() {
  const { user } = useAuth();
  const isCustomer = user?.role === 'customer';

  return {
    canRate: isCustomer,
    canComment: isCustomer,
  };
}