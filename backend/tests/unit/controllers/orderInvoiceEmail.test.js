jest.mock('../../../src/models/User', () => ({ findById: jest.fn() }));
jest.mock('../../../src/services/orderService', () => ({
  createOrder: jest.fn(), OrderError: class OrderError extends Error {},
}));
jest.mock('../../../src/services/invoiceEmail', () => ({ sendInvoiceEmail: jest.fn() }));

const User = require('../../../src/models/User');
const { createOrder } = require('../../../src/services/orderService');
const { sendInvoiceEmail } = require('../../../src/services/invoiceEmail');
const { placeOrder } = require('../../../src/controllers/orderController');

const USER = { _id: '665f00000000000000000001', name: 'Owner', email: 'owner@example.com' };
const ORDER = { _id: '672b00000000000000000001', user: USER._id, status: 'processing' };
const request = () => ({ user: { id: USER._id }, body: {} });
const response = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() });

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

beforeEach(() => {
  jest.resetAllMocks();
  User.findById.mockResolvedValue(USER);
  createOrder.mockResolvedValue(ORDER);
  sendInvoiceEmail.mockResolvedValue({ messageId: 'mail-1' });
});
afterEach(() => jest.restoreAllMocks());

describe('invoice email after order persistence', () => {
  test('waits for the successful save before sending the invoice', async () => {
    const save = deferred();
    createOrder.mockReturnValue(save.promise);
    const res = response();
    const operation = placeOrder(request(), res);
    await Promise.resolve();
    expect(createOrder).toHaveBeenCalledTimes(1);
    expect(sendInvoiceEmail).not.toHaveBeenCalled();
    save.resolve(ORDER);
    await operation;
    expect(sendInvoiceEmail).toHaveBeenCalledWith(ORDER, USER);
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('never sends an invoice for a save that eventually fails', async () => {
    const save = deferred();
    createOrder.mockReturnValue(save.promise);
    const operation = placeOrder(request(), response());
    await Promise.resolve();
    save.reject(new Error('save failed'));
    await expect(operation).rejects.toThrow('save failed');
    expect(sendInvoiceEmail).not.toHaveBeenCalled();
  });

  test('returns the same saved order when the later email attempt fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const mail = deferred();
    sendInvoiceEmail.mockReturnValue(mail.promise);
    const res = response();
    const operation = placeOrder(request(), res);
    await Promise.resolve();
    await Promise.resolve();
    expect(sendInvoiceEmail).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
    mail.reject(new Error('mail failed'));
    await operation;
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ order: ORDER });
    expect(createOrder).toHaveBeenCalledTimes(1);
  });
});
