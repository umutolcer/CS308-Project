import { apiGet, apiPost } from './client';

const base = (productId) => `/products/${encodeURIComponent(productId)}`;

// Answers { canRate, canComment }; needs a logged-in user
export function getReviewEligibility(productId) {
  return apiGet(`${base(productId)}/review-eligibility`);
}

export function submitRating(productId, value) {
  return apiPost(`${base(productId)}/ratings`, { value });
}