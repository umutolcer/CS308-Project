import { beforeEach, describe, expect, test, vi } from 'vitest';

import { apiGet, apiPost } from '../../src/api/client';
import { getReviewEligibility, submitRating } from '../../src/api/reviews';
import { getComments } from '../../src/api/reviews';

vi.mock('../../src/api/client', () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
}));

describe('reviews API', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test('getReviewEligibility asks the backend for the product', async () => {
    apiGet.mockResolvedValue({ canRate: true, canComment: false });

    await expect(getReviewEligibility('abc')).resolves.toEqual({
      canRate: true,
      canComment: false,
    });
    expect(apiGet).toHaveBeenCalledWith('/products/abc/review-eligibility');
  });

  test('submitRating posts the value', async () => {
    apiPost.mockResolvedValue({});

    await submitRating('abc', 4);

    expect(apiPost).toHaveBeenCalledWith('/products/abc/ratings', { value: 4 });
  });

  test('the product id is encoded', async () => {
    apiGet.mockResolvedValue({});

    await getReviewEligibility('a/b');

    expect(apiGet).toHaveBeenCalledWith('/products/a%2Fb/review-eligibility');
  });

  test('getComments returns the list from { comments }', async () => {
    apiGet.mockResolvedValue({ comments: [{ _id: 'c1', text: 'Great' }] });

    await expect(getComments('abc')).resolves.toEqual([{ _id: 'c1', text: 'Great' }]);
    expect(apiGet).toHaveBeenCalledWith('/products/abc/comments');
  });

  test('getComments also accepts a bare array', async () => {
    apiGet.mockResolvedValue([{ _id: 'c1', text: 'Great' }]);

    await expect(getComments('abc')).resolves.toEqual([{ _id: 'c1', text: 'Great' }]);
  });

  test('getComments returns an empty list when the answer has no comments', async () => {
    apiGet.mockResolvedValue({});

    await expect(getComments('abc')).resolves.toEqual([]);
  });
});