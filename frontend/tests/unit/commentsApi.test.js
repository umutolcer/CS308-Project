import { beforeEach, describe, expect, test, vi } from 'vitest';

import { apiGet, apiPatch } from '../../src/api/client';
import { getPendingComments, reviewComment } from '../../src/api/comments';

vi.mock('../../src/api/client', () => ({ apiGet: vi.fn(), apiPatch: vi.fn() }));

const comment = { _id: 'c1', text: 'Great laptop', user: { name: 'Ada' }, product: { name: 'Laptop' } };

beforeEach(() => vi.clearAllMocks());

describe('getPendingComments', () => {
  test('returns the list from GET /comments/pending', async () => {
    apiGet.mockResolvedValue([comment]);

    await expect(getPendingComments()).resolves.toEqual([comment]);
    expect(apiGet).toHaveBeenCalledWith('/comments/pending');
  });

  test.each([
    ['not a list', { comments: [comment] }],
    ['a comment without an id', [{ text: 'Hi' }]],
    ['a comment without text', [{ _id: 'c1' }]],
    ['an empty entry', [null]],
  ])('rejects %s', async (_name, response) => {
    apiGet.mockResolvedValue(response);

    await expect(getPendingComments()).rejects.toThrow('invalid comment list');
  });
});

describe('reviewComment', () => {
  test.each(['approved', 'rejected'])('sends %s and returns the comment', async (status) => {
    apiPatch.mockResolvedValue({ comment: { ...comment, status } });

    await expect(reviewComment('c1', status)).resolves.toEqual({ ...comment, status });
    expect(apiPatch).toHaveBeenCalledWith('/comments/c1', { status });
  });

  test('rejects an unknown status without calling the server', async () => {
    await expect(reviewComment('c1', 'pending')).rejects.toThrow('Unknown review status');
    expect(apiPatch).not.toHaveBeenCalled();
  });

  test.each([[{}], [{ comment: { ...comment, status: 'pending' } }]])(
    'fails when the server does not confirm the review',
    async (response) => {
      apiPatch.mockResolvedValue(response);

      await expect(reviewComment('c1', 'approved')).rejects.toThrow('did not confirm');
    },
  );
});
