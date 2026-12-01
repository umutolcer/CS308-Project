import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { getReviewEligibility } from '../../src/api/reviews';
import { useReviewEligibility } from '../../src/reviews/useReviewEligibility';

const { authState } = vi.hoisted(() => ({ authState: { value: { user: null } } }));

vi.mock('../../src/api/reviews', () => ({
  getReviewEligibility: vi.fn(),
}));

vi.mock('../../src/auth/authContext', () => ({
  useAuth: () => authState.value,
}));

describe('useReviewEligibility', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    authState.value = { user: null };
  });

  test('a guest cannot rate or comment and nothing is requested', () => {
    const { result } = renderHook(() => useReviewEligibility('abc'));

    expect(result.current).toEqual({ canRate: false, canComment: false });
    expect(getReviewEligibility).not.toHaveBeenCalled();
  });

  test('a logged-in user gets the answer of the backend', async () => {
    authState.value = { user: { name: 'Ada' } };
    getReviewEligibility.mockResolvedValue({ canRate: true, canComment: false });

    const { result } = renderHook(() => useReviewEligibility('abc'));

    await waitFor(() => expect(result.current).toEqual({ canRate: true, canComment: false }));
    expect(getReviewEligibility).toHaveBeenCalledWith('abc');
  });

  test('an error means the user is not allowed', async () => {
    authState.value = { user: { name: 'Ada' } };
    getReviewEligibility.mockRejectedValue(new Error('Forbidden'));

    const { result } = renderHook(() => useReviewEligibility('abc'));

    await waitFor(() => expect(getReviewEligibility).toHaveBeenCalled());
    expect(result.current).toEqual({ canRate: false, canComment: false });
  });
});