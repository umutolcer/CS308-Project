import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('../../src/api/client', () => ({ apiGet: vi.fn() }));

const { apiGet } = await import('../../src/api/client');
const { getCategories } = await import('../../src/api/categories');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('getCategories', () => {
  test('requests /categories and returns the list', async () => {
    const list = [{ _id: 'c1', name: 'Laptops' }, { _id: 'c2', name: 'Phones' }];
    apiGet.mockResolvedValue(list);

    await expect(getCategories()).resolves.toEqual(list);
    expect(apiGet).toHaveBeenCalledWith('/categories');
  });

  test('returns an empty list as it is', async () => {
    apiGet.mockResolvedValue([]);

    await expect(getCategories()).resolves.toEqual([]);
  });

  test.each([
    ['not an array', { categories: [] }],
    ['a missing name', [{ _id: 'c1' }]],
    ['an empty id', [{ _id: '', name: 'Laptops' }]],
    ['a null entry', [null]],
  ])('rejects a malformed response: %s', async (_name, response) => {
    apiGet.mockResolvedValue(response);

    await expect(getCategories()).rejects.toThrow('invalid category list');
  });

  test('passes an api error on', async () => {
    apiGet.mockRejectedValue(new Error('Could not reach the server'));

    await expect(getCategories()).rejects.toThrow('Could not reach the server');
  });
});