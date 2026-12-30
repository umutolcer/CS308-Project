jest.mock('../../../src/models/User', () => ({
  STAFF_ROLES: jest.requireActual('../../../src/models/User').STAFF_ROLES,
  findById: jest.fn(),
}));
jest.mock('../../../src/models/Order', () => ({ findById: jest.fn() }));
jest.mock('../../../src/services/invoicePdf', () => ({ generateInvoicePdf: jest.fn() }));

const User = require('../../../src/models/User');
const Order = require('../../../src/models/Order');
const { generateInvoicePdf } = require('../../../src/services/invoicePdf');
const { getInvoice } = require('../../../src/controllers/invoiceController');

const OWNER = '665f00000000000000000001';
const OTHER = '665f00000000000000000002';
const ORDER = '672b00000000000000000001';
const PDF = Buffer.from('%PDF-test');
const request = () => ({ user: { id: OWNER, role: 'customer' }, params: { id: ORDER } });
const response = () => ({
  status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis(),
  set: jest.fn().mockReturnThis(), send: jest.fn().mockReturnThis(),
});

let viewer;
let savedOrder;
let customer;

beforeEach(() => {
  jest.resetAllMocks();
  viewer = { _id: OWNER, name: 'Current owner name', role: 'customer' };
  customer = { _id: OTHER, name: 'Original customer' };
  savedOrder = { _id: ORDER, user: OWNER, customerName: 'Checkout name' };
  User.findById.mockImplementation((id) => ({
    select: jest.fn().mockImplementation(async () => String(id) === OWNER ? viewer : customer),
  }));
  Order.findById.mockResolvedValue(savedOrder);
  generateInvoicePdf.mockResolvedValue(PDF);
});

describe('getInvoice', () => {
  test('sends the owner a private PDF download from their saved order', async () => {
    const res = response();
    await getInvoice(request(), res);
    expect(Order.findById).toHaveBeenCalledWith(ORDER);
    expect(generateInvoicePdf).toHaveBeenCalledWith(savedOrder, 'Checkout name');
    expect(res.set).toHaveBeenCalledWith(expect.objectContaining({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="invoice-${ORDER}.pdf"`,
      'Cache-Control': 'private, no-store',
    }));
    expect(res.send).toHaveBeenCalledWith(PDF);
  });

  test('returns 403 for another customer without generating a PDF', async () => {
    savedOrder.user = OTHER;
    const req = request();
    req.body = { user: OTHER, role: 'sales_manager' };
    req.query = { user: OTHER };
    const res = response();
    await getInvoice(req, res);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(generateInvoicePdf).not.toHaveBeenCalled();
    expect(User.findById).toHaveBeenCalledTimes(1);
  });

  test.each(['sales_manager', 'product_manager', 'support_agent'])(
    'allows current staff role %s to read another customer invoice', async (role) => {
      viewer.role = role;
      savedOrder.user = OTHER;
      const res = response();
      await getInvoice(request(), res);
      expect(res.send).toHaveBeenCalledWith(PDF);
    }
  );

  test('rejects a stale staff token after the account is demoted', async () => {
    savedOrder.user = OTHER;
    const req = request();
    req.user.role = 'sales_manager';
    const res = response();
    await getInvoice(req, res);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('rejects unknown roles instead of treating all non-customers as staff', async () => {
    viewer.role = 'unknown';
    savedOrder.user = OTHER;
    const res = response();
    await getInvoice(request(), res);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  test('returns 401 when the token account has been deleted', async () => {
    viewer = null;
    const res = response();
    await getInvoice(request(), res);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(Order.findById).not.toHaveBeenCalled();
  });

  test.each([undefined, '', 'invalid'])('returns 401 for invalid token subject %p', async (id) => {
    const req = request();
    req.user.id = id;
    const res = response();
    await getInvoice(req, res);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(User.findById).not.toHaveBeenCalled();
  });

  test('returns 400 for a malformed order id before querying orders', async () => {
    const req = request();
    req.params.id = 'invalid';
    const res = response();
    await getInvoice(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(Order.findById).not.toHaveBeenCalled();
  });

  test('returns 404 for a missing order', async () => {
    Order.findById.mockResolvedValue(null);
    const res = response();
    await getInvoice(request(), res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(generateInvoicePdf).not.toHaveBeenCalled();
  });

  test('uses the owner account name for an older order', async () => {
    delete savedOrder.customerName;
    await getInvoice(request(), response());
    expect(generateInvoicePdf).toHaveBeenCalledWith(savedOrder, viewer.name);
  });

  test('uses the customer name, not the staff name, for an older order', async () => {
    delete savedOrder.customerName;
    savedOrder.user = OTHER;
    viewer.role = 'product_manager';
    await getInvoice(request(), response());
    expect(User.findById).toHaveBeenCalledWith(OTHER);
    expect(generateInvoicePdf).toHaveBeenCalledWith(savedOrder, customer.name);
  });

  test('still allows staff to download an old invoice after its customer is deleted', async () => {
    delete savedOrder.customerName;
    savedOrder.user = OTHER;
    customer = null;
    viewer.role = 'support_agent';
    await getInvoice(request(), response());
    expect(generateInvoicePdf).toHaveBeenCalledWith(savedOrder, 'Customer account unavailable');
  });

  test('does not send PDF headers if rendering fails', async () => {
    generateInvoicePdf.mockRejectedValue(new Error('PDF failed'));
    const res = response();
    await expect(getInvoice(request(), res)).rejects.toThrow('PDF failed');
    expect(res.set).not.toHaveBeenCalled();
    expect(res.send).not.toHaveBeenCalled();
  });

  test('propagates unexpected database errors to the central handler', async () => {
    Order.findById.mockRejectedValue(new Error('DB failed'));
    await expect(getInvoice(request(), response())).rejects.toThrow('DB failed');
    expect(generateInvoicePdf).not.toHaveBeenCalled();
  });
});
