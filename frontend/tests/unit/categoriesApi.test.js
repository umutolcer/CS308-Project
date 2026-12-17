import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('../../src/api/client', () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiDelete: vi.fn(),
}));

const { apiGet, apiPost, apiDelete } = await import('../../src/api/client');
const { createCategory, deleteCategory, getCategories } = await import('../../src/api/categories');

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

describe('createCategory', () => {
  test('posts the name and returns a wrapped category', async () => {
    apiPost.mockResolvedValue({ category: { _id: 'c3', name: 'Tablets' } });

    await expect(createCategory('Tablets')).resolves.toEqual({ _id: 'c3', name: 'Tablets' });
    expect(apiPost).toHaveBeenCalledWith('/categories', { name: 'Tablets' });
  });

  test('also accepts the category object itself', async () => {
    apiPost.mockResolvedValue({ _id: 'c3', name: 'Tablets' });

    await expect(createCategory('Tablets')).resolves.toEqual({ _id: 'c3', name: 'Tablets' });
  });

  test('rejects an answer without a category', async () => {
    apiPost.mockResolvedValue({});

    await expect(createCategory('Tablets')).rejects.toThrow('did not return the new category');
  });

  test('passes an api error on', async () => {
    apiPost.mockRejectedValue(Object.assign(new Error('Category already exists'), { status: 409 }));

    await expect(createCategory('Tablets')).rejects.toThrow('Category already exists');
  });
});

describe('deleteCategory', () => {
  test('sends DELETE for the encoded id', async () => {
    apiDelete.mockResolvedValue({});

    await deleteCategory('c 1');

    expect(apiDelete).toHaveBeenCalledWith('/categories/c%201');
  });

  test('refuses an empty id without calling the server', async () => {
    await expect(deleteCategory('')).rejects.toThrow('Category id is required');
    expect(apiDelete).not.toHaveBeenCalled();
  });

  test('passes the "still has products" error on with its status', async () => {
    apiDelete.mockRejectedValue(Object.assign(new Error('Category still has products'), { status: 409 }));

    await expect(deleteCategory('c1')).rejects.toMatchObject({
      message: 'Category still has products',
      status: 409,
    });
  });
});