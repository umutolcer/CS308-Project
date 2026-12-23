const request = require('supertest');
const jwt = require('jsonwebtoken');

// The service is mocked, so these tests never connect to MongoDB
jest.mock('../../src/services/cancelOrderService');
const { cancelOrder } = require('../../src/services/cancelOrderService');
const { OrderError } = require('../../src/services/orderService');
const app = require('../../src/app');

const SECRET = 'test-secret';
const USER_ID = '665f1c2e8b3a4d0012345678';
const ORDER_ID = '672c00000000000000000001';

const tokenFor = (role) => jwt.sign({ role }, SECRET, { subject: USER_ID });
const as = (role) => ({ Authorization: `Bearer ${tokenFor(role)}` });
const cancelUrl = `/api/orders/${ORDER_ID}/cancel`;

describe('PATCH /api/orders/:id/cancel', () => {
  beforeAll(() => {
    process.env.JWT_SECRET = SECRET;
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  test('cancels the order of the logged-in customer', async () => {
    // Arrange
    const order = { _id: ORDER_ID, status: 'cancelled' };
    cancelOrder.mockResolvedValue(order);

    // Act
    const res = await request(app).patch(cancelUrl).set(as('customer'));

    // Assert
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ order });
    expect(cancelOrder).toHaveBeenCalledWith(ORDER_ID, USER_ID);
  });

  test('requires a login', async () => {
    // Act
    const res = await request(app).patch(cancelUrl);

    // Assert
    expect(res.status).toBe(401);
    expect(cancelOrder).not.toHaveBeenCalled();
  });

  test.each(['product_manager', 'sales_manager'])('is not allowed for a %s', async (role) => {
    // Act
    const res = await request(app).patch(cancelUrl).set(as(role));

    // Assert
    expect(res.status).toBe(403);
    expect(cancelOrder).not.toHaveBeenCalled();
  });

  test.each([
    [400, 'Invalid order id'],
    [404, 'Order not found'],
    [409, 'Only processing orders can be cancelled; this order is delivered'],
  ])('answers %i with the service message', async (status, message) => {
    // Arrange
    cancelOrder.mockRejectedValue(new OrderError(message, status));

    // Act
    const res = await request(app).patch(cancelUrl).set(as('customer'));

    // Assert
    expect(res.status).toBe(status);
    expect(res.body).toEqual({ error: message });
  });

  test('an unexpected error becomes a 500 without details', async () => {
    // Arrange
    cancelOrder.mockRejectedValue(new Error('connection lost'));

    // Act
    const res = await request(app).patch(cancelUrl).set(as('customer'));

    // Assert
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('connection lost');
  });
});
