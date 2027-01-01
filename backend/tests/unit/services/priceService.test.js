const { setPrice, applyDiscount } = require('../../../src/services/priceService');

const ID_A = '672b00000000000000000001';
const ID_B = '672b00000000000000000002';

const product = (data) => ({ _id: ID_A, name: 'MacBook Air', price: 1000, discountRate: 0, save: jest.fn(), ...data });
const oneProduct = (p) => ({ findById: jest.fn().mockResolvedValue(p) });
const manyProducts = (list) => ({ find: jest.fn().mockResolvedValue(list) });

describe('setPrice', () => {
  test('sets the list price and the selling price', async () => {
    // Arrange
    const p = product();

    // Act
    const result = await setPrice(ID_A, 1200, { ProductModel: oneProduct(p) });

    // Assert
    expect(result).toMatchObject({ listPrice: 1200, price: 1200, discountRate: 0 });
    expect(p.save).toHaveBeenCalled();
  });

  test('keeps a running discount on the new price', async () => {
    // Act
    const result = await setPrice(ID_A, 2000, { ProductModel: oneProduct(product({ discountRate: 25 })) });

    // Assert
    expect(result).toMatchObject({ listPrice: 2000, price: 1500 });
  });

  test.each([0, -1, NaN, Infinity, '100', undefined, null])('rejects the price %p with 400', async (price) => {
    const ProductModel = oneProduct(product());

    await expect(setPrice(ID_A, price, { ProductModel })).rejects.toMatchObject({ status: 400 });
    expect(ProductModel.findById).not.toHaveBeenCalled();
  });

  test('rejects an invalid id with 400', async () => {
    await expect(setPrice('abc', 10, { ProductModel: oneProduct(null) })).rejects.toMatchObject({ status: 400 });
  });

  test('returns 404 for an unknown product', async () => {
    await expect(setPrice(ID_A, 10, { ProductModel: oneProduct(null) })).rejects.toMatchObject({ status: 404 });
  });
});

describe('applyDiscount', () => {
  test('calculates the new price from the price before the discount', async () => {
    // Arrange
    const p = product();

    // Act
    const { products, cheaper } = await applyDiscount([ID_A], 20, { ProductModel: manyProducts([p]) });

    // Assert
    expect(products[0]).toMatchObject({ listPrice: 1000, price: 800, discountRate: 20 });
    expect(cheaper).toHaveLength(1);
    expect(p.save).toHaveBeenCalled();
  });

  test('does not stack discounts', async () => {
    const p = product({ listPrice: 1000, price: 800, discountRate: 20 });

    const { products } = await applyDiscount([ID_A], 30, { ProductModel: manyProducts([p]) });

    expect(products[0].price).toBe(700);
  });

  test('rate 0 removes the discount and notifies nobody', async () => {
    const p = product({ listPrice: 1000, price: 800, discountRate: 20 });

    const { products, cheaper } = await applyDiscount([ID_A], 0, { ProductModel: manyProducts([p]) });

    expect(products[0].price).toBe(1000);
    expect(cheaper).toEqual([]);
  });

  test('rounds to 2 decimals', async () => {
    const p = product({ price: 99.99 });

    const { products } = await applyDiscount([ID_A], 33, { ProductModel: manyProducts([p]) });

    expect(products[0].price).toBe(66.99);
  });

  test('looks up each product once', async () => {
    const ProductModel = manyProducts([product()]);

    await applyDiscount([ID_A, ID_A], 10, { ProductModel });

    expect(ProductModel.find).toHaveBeenCalledWith({ _id: { $in: [ID_A] } });
  });

  test('changes nothing when one product is unknown', async () => {
    const p = product();

    await expect(applyDiscount([ID_A, ID_B], 10, { ProductModel: manyProducts([p]) })).rejects.toMatchObject({
      status: 404,
    });
    expect(p.save).not.toHaveBeenCalled();
  });

  test.each([
    [[], 10],
    ['abc', 10],
    [Array(101).fill(ID_A), 10],
    [['abc'], 10],
    [[ID_A], -1],
    [[ID_A], 91],
    [[ID_A], '10'],
    [[ID_A], NaN],
  ])('rejects the ids %p with rate %p with 400', async (ids, rate) => {
    const ProductModel = manyProducts([]);

    await expect(applyDiscount(ids, rate, { ProductModel })).rejects.toMatchObject({ status: 400 });
    expect(ProductModel.find).not.toHaveBeenCalled();
  });
});
