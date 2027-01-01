import { describe, expect, test } from 'vitest';

import { EMPTY_PRODUCT, toNewProduct, validateProduct, validateStock } from '../../src/utils/productValidators';

const valid = {
  ...EMPTY_PRODUCT,
  name: ' Kindle ',
  model: 'Paperwhite',
  serialNumber: 'TAB-KND-001',
  category: 'cat-1',
  description: 'E-book reader',
  price: '5999.90',
  quantityInStock: '7',
  warrantyStatus: 'yes',
  distributorInfo: 'Amazon Türkiye',
};

describe('validateProduct', () => {
  test('accepts a complete product without a cost or an image', () => {
    expect(validateProduct(valid)).toEqual({});
  });

  test('an empty form reports every required field, but not the cost and the image', () => {
    expect(Object.keys(validateProduct(EMPTY_PRODUCT)).sort()).toEqual([
      'category', 'description', 'distributorInfo', 'model', 'name',
      'price', 'quantityInStock', 'serialNumber', 'warrantyStatus',
    ]);
  });

  test('a text with only spaces counts as empty', () => {
    expect(validateProduct({ ...valid, name: '   ' })).toEqual({ name: 'Name is required' });
  });

  test.each(['0', '-5', 'abc', '10,50', '1.999'])('rejects the price %s', (price) => {
    expect(validateProduct({ ...valid, price })).toHaveProperty('price');
  });

  test.each(['-1', 'abc', '1.999'])('rejects the cost %s', (cost) => {
    expect(validateProduct({ ...valid, cost })).toHaveProperty('cost');
  });

  test.each(['javascript:alert(1)', 'picture.png'])('rejects the image address %s', (imageUrl) => {
    expect(validateProduct({ ...valid, imageUrl })).toHaveProperty('imageUrl');
  });

  test.each(['https://example.com/a.png', '/images/products/a.svg'])('accepts the image address %s', (imageUrl) => {
    expect(validateProduct({ ...valid, imageUrl })).toEqual({});
  });
});

describe('validateStock', () => {
  test.each(['0', '25', ' 3 '])('accepts %s', (stock) => {
    expect(validateStock(stock)).toBe('');
  });

  test.each(['', '-1', '1.5', 'ten', '99999999999999999999'])('rejects "%s"', (stock) => {
    expect(validateStock(stock)).not.toBe('');
  });
});

describe('toNewProduct', () => {
  test('sends trimmed texts, real numbers and a boolean, and leaves out the empty optional fields', () => {
    expect(toNewProduct(valid)).toEqual({
      name: 'Kindle',
      model: 'Paperwhite',
      serialNumber: 'TAB-KND-001',
      category: 'cat-1',
      description: 'E-book reader',
      price: 5999.9,
      quantityInStock: 7,
      warrantyStatus: true,
      distributorInfo: 'Amazon Türkiye',
    });
  });

  test('sends the cost and the image when they are filled in', () => {
    const product = toNewProduct({ ...valid, cost: '0', imageUrl: ' /images/a.svg ', warrantyStatus: 'no' });
    expect(product).toMatchObject({ cost: 0, imageUrl: '/images/a.svg', warrantyStatus: false });
  });
});
