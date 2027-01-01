const request = require('supertest');
const jwt = require('jsonwebtoken');
const { PDFDocument } = require('pdf-lib');
const Order = require('../../src/models/Order');
const User = require('../../src/models/User');
const app = require('../../src/app');

const secret = 'invoice-list-test-only';
const previousSecret = process.env.JWT_SECRET;
const managerId = '665f00000000000000000001';
const order = {
  _id: '672b000000000000000000ab',
  user: '665f00000000000000000002',
  customerName: 'Test Customer',
  createdAt: new Date('2026-12-31T23:59:59.999Z'),
  totalPrice: 42,
  status: 'processing',
  items: [{ name: 'Headphones', quantity: 1, unitPrice: 42 }],
  deliveryAddress: 'Test address',
  payment: { cardLast4: '4242', transactionId: 'private' },
};
const dates = { from: '2026-12-01', to: '2026-12-31' };
const path = '/api/invoices';
function auth(role = 'sales_manager', subject = managerId) {
  return 'Bearer ' + jwt.sign({ role }, secret, { subject, expiresIn: '1h' });
}
function list(query = dates, authorization = auth()) {
  return request(app).get(path).set('Authorization', authorization).query(query);
}

beforeAll(() => { process.env.JWT_SECRET = secret; });
afterAll(() => {
  if (previousSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = previousSecret;
});

let viewer;
let orders;
let accounts;
beforeEach(() => {
  viewer = { _id: managerId, role: 'sales_manager' };
  jest.spyOn(User, 'findById').mockImplementation(() => ({ select: async () => viewer }));
  accounts = {
    select: jest.fn().mockReturnThis(),
    lean: jest.fn().mockResolvedValue([]),
  };
  jest.spyOn(User, 'find').mockReturnValue(accounts);
  orders = {
    select: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
    lean: jest.fn().mockResolvedValue([order]),
  };
  jest.spyOn(Order, 'find').mockReturnValue(orders);
  jest.spyOn(Order, 'findById').mockResolvedValue(order);
});
afterEach(() => jest.restoreAllMocks());

describe('GET /api/invoices', () => {
  test('rejects missing or invalid authentication before querying the database', async () => {
    await request(app).get(path).query(dates).expect(401);
    await list(dates, 'Bearer invalid').expect(401);
    await list(dates, auth('sales_manager', 'bad')).expect(401);
    expect(User.findById).not.toHaveBeenCalled();
    expect(Order.find).not.toHaveBeenCalled();
  });

  test.each(['customer', 'support_agent'])('denies the %s role', async role => {
    await list(dates, auth(role)).expect(403);
    expect(Order.find).not.toHaveBeenCalled();
  });

  test('checks the current account for deleted users and revoked access', async () => {
    viewer = null;
    await list().expect(401);
    viewer = { role: 'customer' };
    await list().expect(403);
    expect(User.findById).toHaveBeenCalledWith(managerId);
    expect(Order.find).not.toHaveBeenCalled();
  });

  test.each([
    {}, { from: dates.from }, { to: dates.to }, { ...dates, to: '' },
    { ...dates, from: '2026-2-01' }, { ...dates, from: '2026-02-29' },
    { ...dates, to: '2026-13-01' }, { ...dates, to: '2026-12-31T12:00:00Z' },
    { ...dates, from: [dates.from, dates.from] }, { from: dates.to, to: dates.from },
  ])('rejects invalid range %j', async query => {
    await list(query).expect(400);
    expect(Order.find).not.toHaveBeenCalled();
  });

  test('accepts a single leap day with no matches', async () => {
    orders.lean.mockResolvedValueOnce([]);
    await list({ from: '2024-02-29', to: '2024-02-29' }).expect(200, { invoices: [] });
    expect(Order.find).toHaveBeenCalledWith({ createdAt: {
      $gte: new Date('2024-02-29T00:00:00Z'), $lt: new Date('2024-03-01T00:00:00Z'),
    } });
  });

  test.each(['in-transit', 'delivered', 'cancelled'])('includes %s orders with their status', async status => {
    const otherId = '672b000000000000000000ac';
    orders.lean.mockResolvedValueOnce([order, { ...order, _id: otherId, status }]);
    const res = await list().expect(200);
    expect(orders.select).toHaveBeenCalledWith(expect.stringMatching(/\bstatus\b/));
    expect(res.body.invoices).toMatchObject([
      { orderId: order._id, status: 'processing' },
      { orderId: otherId, status },
    ]);
  });

  test('keeps the checkout name and looks up missing names by owner in one query', async () => {
    const otherUser = '665f00000000000000000003';
    orders.lean.mockResolvedValueOnce([
      order,
      { ...order, _id: '672b000000000000000000ac', customerName: undefined },
      { ...order, _id: '672b000000000000000000ad', user: otherUser, customerName: null },
      { ...order, _id: '672b000000000000000000ae', customerName: '  ' },
    ]);
    // Account results need not come back in invoice order.
    accounts.lean.mockResolvedValueOnce([
      { _id: otherUser, name: 'Other Customer' },
      { _id: order.user, name: 'Current Account Name' },
    ]);

    const res = await list().expect(200);
    expect(res.body.invoices.map(invoice => invoice.customerName)).toEqual([
      order.customerName, 'Current Account Name', 'Other Customer', 'Current Account Name',
    ]);
    expect(orders.select).toHaveBeenCalledWith(expect.stringMatching(/\buser\b/));
    expect(User.find).toHaveBeenCalledTimes(1);
    expect(User.find).toHaveBeenCalledWith({ _id: { $in: [order.user, otherUser] } });
    expect(accounts.select).toHaveBeenCalledWith('name');
    expect(res.body.invoices[1]).not.toHaveProperty('user');
  });

  test('uses the PDF fallback when an older order belongs to a deleted account', async () => {
    orders.lean.mockResolvedValueOnce([{ ...order, customerName: undefined }]);
    const res = await list().expect(200);
    expect(res.body.invoices[0].customerName).toBe('Customer account unavailable');
  });

  test.each(['sales_manager', 'product_manager'])(
    '%s can list invoices and open the existing PDF endpoint', async role => {
      viewer.role = role;
      const bearer = auth(role);
      const res = await list(dates, bearer).expect(200).expect('Cache-Control', 'private, no-store');
      expect(Order.find).toHaveBeenCalledWith({ createdAt: {
        $gte: new Date('2026-12-01T00:00:00Z'), $lt: new Date('2027-01-01T00:00:00Z'),
      } });
      expect(orders.sort).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
      expect(User.find).not.toHaveBeenCalled();
      expect(res.body.invoices).toEqual([{
        orderId: order._id,
        invoiceNumber: 'INV-672B000000000000000000AB',
        createdAt: order.createdAt.toISOString(),
        customerName: order.customerName,
        totalPrice: order.totalPrice,
        status: order.status,
        pdfUrl: `/api/orders/${order._id}/invoice`,
      }]);
      expect(Order.findById).not.toHaveBeenCalled();
      const pdf = await request(app).get(res.body.invoices[0].pdfUrl)
        .set('Authorization', bearer).expect(200).expect('Content-Type', /application\/pdf/);
      expect(Order.findById).toHaveBeenCalledWith(order._id);
      const document = await PDFDocument.load(pdf.body);
      expect(document.getPageCount()).toBeGreaterThan(0);
    }
  );
});
