const request = require('supertest');
const jwt = require('jsonwebtoken');

// The services are mocked, so these tests never connect to MongoDB or send mail
jest.mock('../../src/services/priceService', () => ({
  ...jest.requireActual('../../src/services/priceService'),
  setPrice: jest.fn(),
  applyDiscount: jest.fn(),
}));
jest.mock('../../src/services/discountEmail');
const { setPrice, applyDiscount, PriceError } = require('../../src/services/priceService');
const { notifyWishlists } = require('../../src/services/discountEmail');
const app = require('../../src/app');

const SECRET = 'test-secret';
const ID = '672b00000000000000000001';
const as = (role) => ({
  Authorization: `Bearer ${jwt.sign({ role }, SECRET, { subject: '665f1c2e8b3a4d0012345678' })}`,
});

const calls = [
  ['PATCH /api/products/:id/price', () => request(app).patch(`/api/products/${ID}/price`).send({ price: 10 })],
  ['POST /api/discounts', () => request(app).post('/api/discounts').send({ productIds: [ID], rate: 10 })],
];

describe('price endpoints', () => {
  beforeAll(() => {
    process.env.JWT_SECRET = SECRET;
  });

  beforeEach(() => {
    jest.resetAllMocks();
    setPrice.mockResolvedValue({ _id: ID, price: 10 });
    applyDiscount.mockResolvedValue({ products: [{ _id: ID }], cheaper: [{ _id: ID }] });
    notifyWishlists.mockResolvedValue(2);
  });

  describe.each(calls)('%s', (_, call) => {
    test('returns 401 without a token', async () => {
      expect((await call()).status).toBe(401);
    });

    test.each(['customer', 'product_manager', 'support_agent'])('returns 403 for the %s role', async (role) => {
      expect((await call().set(as(role))).status).toBe(403);
      expect(setPrice).not.toHaveBeenCalled();
      expect(applyDiscount).not.toHaveBeenCalled();
    });

    test('works for a sales manager', async () => {
      expect((await call().set(as('sales_manager'))).status).toBe(200);
    });
  });

  test('answers a service error with its status', async () => {
    setPrice.mockRejectedValue(new PriceError('Product not found', 404));

    const res = await calls[0][1]().set(as('sales_manager'));

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Product not found' });
  });

  test('returns the discounted products and the number of customers emailed', async () => {
    const res = await calls[1][1]().set(as('sales_manager'));

    expect(res.body).toEqual({ products: [{ _id: ID }], notified: 2 });
    expect(notifyWishlists).toHaveBeenCalledWith([{ _id: ID }]);
  });

  test('still succeeds when the emails cannot be sent', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    notifyWishlists.mockRejectedValue(new Error('smtp down'));

    const res = await calls[1][1]().set(as('sales_manager'));

    expect(res.status).toBe(200);
    expect(res.body.notified).toBe(0);
  });
});
