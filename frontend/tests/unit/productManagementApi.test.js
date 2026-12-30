import { beforeEach, describe, expect, test, vi } from 'vitest';

import { apiDelete, apiGet, apiPatch, apiPost } from '../../src/api/client';
import { createProduct, deleteProduct, getProducts, updateProductStock } from '../../src/api/products';

vi.mock('../../src/api/client', () => ({
  apiDelete: vi.fn(),
  apiGet: vi.fn(),
  apiPatch: vi.fn(),
  apiPost: vi.fn(),
}));

const product = { _id: 'p-1', name: 'Kindle', price: 5999, quantityInStock: 7 };

beforeEach(() => {
  vi.resetAllMocks();
});

describe('getProducts', () => {
  test('returns the product list', async () => {
    apiGet.mockResolvedValue([product]);

    await expect(getProducts()).resolves.toEqual([product]);
    expect(apiGet).toHaveBeenCalledWith('/products');
  });

  test.each([
    ['not a list', { products: [product] }],
    ['a product without stock', [{ ...product, quantityInStock: undefined }]],
    ['a product with a negative stock', [{ ...product, quantityInStock: -1 }]],
  ])('rejects %s', async (_name, answer) => {
    apiGet.mockResolvedValue(answer);

    await expect(getProducts()).rejects.toThrow('invalid product list');
  });
});

describe('createProduct', () => {
  test.each([
    ['the product itself', product],
    ['the product in an object', { product }],
  ])('posts the fields and returns the new product from %s', async (_name, answer) => {
    apiPost.mockResolvedValue(answer);

    await expect(createProduct({ name: 'Kindle' })).resolves.toEqual(product);
    expect(apiPost).toHaveBeenCalledWith('/products', { name: 'Kindle' });
  });

  test('rejects an answer without the product', async () => {
    apiPost.mockResolvedValue({});

    await expect(createProduct({ name: 'Kindle' })).rejects.toThrow('did not return the new product');
  });
});

describe('updateProductStock', () => {
  test('sends the new stock of one product', async () => {
    apiPatch.mockResolvedValue({ ...product, quantityInStock: 0 });

    await updateProductStock('p/1', 0);

    expect(apiPatch).toHaveBeenCalledWith('/products/p%2F1/stock', { quantityInStock: 0 });
  });

  test('rejects an answer with a different stock', async () => {
    apiPatch.mockResolvedValue(product);

    await expect(updateProductStock('p-1', 3)).rejects.toThrow('did not confirm the new stock');
  });
});

describe('deleteProduct', () => {
  test('deletes one product', async () => {
    apiDelete.mockResolvedValue({});

    await deleteProduct('p-1');

    expect(apiDelete).toHaveBeenCalledWith('/products/p-1');
  });

  test('never sends a request without an id', async () => {
    await expect(deleteProduct('')).rejects.toThrow('Product id is required');
    expect(apiDelete).not.toHaveBeenCalled();
  });
});
