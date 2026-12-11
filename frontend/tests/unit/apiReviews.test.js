import { beforeEach, describe, expect, test, vi } from 'vitest';

import { apiPost } from '../../src/api/client';
import { submitRating } from '../../src/api/reviews';

vi.mock('../../src/api/client', () => ({
  apiPost: vi.fn(),
}));

describe('reviews API', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test('submitRating posts the value', async () => {
    apiPost.mockResolvedValue({});

    await submitRating('abc', 4);

    expect(apiPost).toHaveBeenCalledWith('/products/abc/ratings', { value: 4 });
  });

  test('the product id is encoded', async () => {
    apiPost.mockResolvedValue({});

    await submitRating('a/b', 5);

    expect(apiPost).toHaveBeenCalledWith('/products/a%2Fb/ratings', { value: 5 });
  });
});