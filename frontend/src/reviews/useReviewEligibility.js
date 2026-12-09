import { useAuth } from '../auth/authContext';

export function useReviewEligibility() {
  const { user } = useAuth();
  const isCustomer = user?.role === 'customer';
  return { canRate: isCustomer, canComment: isCustomer };
}