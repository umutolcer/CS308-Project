const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../../src/models/User', () => ({
  STAFF_ROLES: jest.requireActual('../../src/models/User').STAFF_ROLES,
  findById: jest.fn(),
}));
jest.mock('../../src/models/Order', () => ({ findById: jest.fn() }));
jest.mock('../../src/services/invoicePdf', () => ({ generateInvoicePdf: jest.fn() }));

const User = require('../../src/models/User');
const Order = require('../../src/models/Order');
const { generateInvoicePdf } = require('../../src/services/invoicePdf');
const app = require('../../src/app');

const SECRET = 'invoice-test-secret';
const OWNER = '665f00000000000000000001';
const ORDER = '672b00000000000000000001';
const PDF = Buffer.from('%PDF-1.7\nmock invoice');
const token = (options = {}) => jwt.sign({ role: 'customer' }, SECRET, {
  subject: OWNER, algorithm: 'HS256', ...options,
});
const get = (bearer) => {
  const req = request(app).get(`/api/orders/${ORDER}/invoice`);
  return bearer ? req.set('Authorization', `Bearer ${bearer}`) : req;
};

let previousSecret;
beforeAll(() => {
  previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = SECRET;
});
afterAll(() => {
  if (previousSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = previousSecret;
});

beforeEach(() => {
  jest.resetAllMocks();
  User.findById.mockReturnValue({
    select: jest.fn().mockResolvedValue({ _id: OWNER, name: 'Owner', role: 'customer' }),
  });
  Order.findById.mockResolvedValue({ _id: ORDER, user: OWNER, customerName: 'Owner' });
  generateInvoicePdf.mockResolvedValue(PDF);
});

// Real Express routing/JWT verification; database and PDF creation are mocked.
// Supertest uses a temporary local listener, never a real MongoDB connection.
describe('GET /api/orders/:id/invoice', () => {
  test('requires authentication before looking up an order', async () => {
    const res = await get();
    expect(res.status).toBe(401);
    expect(User.findById).not.toHaveBeenCalled();
    expect(Order.findById).not.toHaveBeenCalled();
  });

  test.each(['invalid.token', () => token({ expiresIn: -1 })])(
    'rejects an invalid or expired token', async (bearer) => {
      const res = await get(typeof bearer === 'function' ? bearer() : bearer);
      expect(res.status).toBe(401);
      expect(generateInvoicePdf).not.toHaveBeenCalled();
    }
  );

  test('rejects a token with a different signing key', async () => {
    const res = await get(jwt.sign({ role: 'customer' }, 'wrong-secret', { subject: OWNER }));
    expect(res.status).toBe(401);
  });

  test('returns actual binary bytes with download and privacy headers', async () => {
    const res = await get(token());
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^application\/pdf/);
    expect(res.headers['content-disposition']).toBe(`attachment; filename="invoice-${ORDER}.pdf"`);
    expect(res.headers['cache-control']).toBe('private, no-store');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.body).toEqual(PDF);
  });

  test('returns 403 when an authenticated customer asks for another account invoice', async () => {
    Order.findById.mockResolvedValue({ _id: ORDER, user: '665f00000000000000000002' });
    const res = await get(token());
    expect(res.status).toBe(403);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(generateInvoicePdf).not.toHaveBeenCalled();
  });

  test('returns a generic 500 if PDF creation fails without sending a partial file', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      generateInvoicePdf.mockRejectedValue(new Error('internal PDF failure'));
      const res = await get(token());
      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: 'Internal server error' });
      expect(res.headers['content-disposition']).toBeUndefined();
    } finally {
      log.mockRestore();
    }
  });
});
