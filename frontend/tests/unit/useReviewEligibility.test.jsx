import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { useReviewEligibility } from '../../src/reviews/useReviewEligibility';

const { authState } = vi.hoisted(() => ({
  authState: { value: { user: null } },
}));

vi.mock('../../src/auth/authContext', () => ({
  useAuth: () => authState.value,
}));

describe('useReviewEligibility', () => {
  beforeEach(() => {
    authState.value = { user: null };
  });

  test('a guest cannot rate', () => {
    const { result } = renderHook(() => useReviewEligibility());

    expect(result.current.canRate).toBe(false);
  });

  test('a customer can rate', () => {
    authState.value = { user: { name: 'Ada', role: 'customer' } };
    const { result } = renderHook(() => useReviewEligibility());

    expect(result.current.canRate).toBe(true);
  });

  test('staff accounts cannot rate', () => {
    authState.value = { user: { name: 'Pat', role: 'product_manager' } };
    const { result } = renderHook(() => useReviewEligibility());

    expect(result.current.canRate).toBe(false);
  });

  test('a customer can comment, a guest and staff cannot', () => {
    authState.value = { user: { name: 'Ada', role: 'customer' } };
    expect(renderHook(() => useReviewEligibility()).result.current.canComment).toBe(true);

    authState.value = { user: null };
    expect(renderHook(() => useReviewEligibility()).result.current.canComment).toBe(false);

    authState.value = { user: { name: 'Pat', role: 'product_manager' } };
    expect(renderHook(() => useReviewEligibility()).result.current.canComment).toBe(false);
  });
});