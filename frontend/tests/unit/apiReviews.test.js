import { beforeEach, describe, expect, test, vi } from 'vitest';

import { apiGet, apiPost } from '../../src/api/client';
import {
  getComments,
  submitRating,
  submitComment,
} from '../../src/api/reviews';

vi.mock('../../src/api/client', () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
}));

describe('reviews API', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test('submitRating posts the value', async () => {
    apiPost.mockResolvedValue({});

    await submitRating('abc', 4);

    expect(apiPost).toHaveBeenCalledWith('/products/abc/ratings', {
      value: 4,
    });
  });

  test('the product id is encoded', async () => {
    apiPost.mockResolvedValue({});

    await submitRating('a/b', 5);

    expect(apiPost).toHaveBeenCalledWith('/products/a%2Fb/ratings', {
      value: 5,
    });
  });

  test('getComments returns the list from { comments }', async () => {
    apiGet.mockResolvedValue({
      comments: [{ _id: 'c1', text: 'Great' }],
    });

    await expect(getComments('abc')).resolves.toEqual([
      { _id: 'c1', text: 'Great' },
    ]);

    expect(apiGet).toHaveBeenCalledWith('/products/abc/comments');
  });

  test('getComments also accepts a bare array', async () => {
    apiGet.mockResolvedValue([{ _id: 'c1', text: 'Great' }]);

    await expect(getComments('abc')).resolves.toEqual([
      { _id: 'c1', text: 'Great' },
    ]);
  });

  test('getComments returns an empty list when the answer has no comments', async () => {
    apiGet.mockResolvedValue({});

    await expect(getComments('abc')).resolves.toEqual([]);
  });

  test('submitComment posts the text', async () => {
    apiPost.mockResolvedValue({});

    await submitComment('abc', 'Great sound');

    expect(apiPost).toHaveBeenCalledWith('/products/abc/comments', {
      text: 'Great sound',
    });
  });
});