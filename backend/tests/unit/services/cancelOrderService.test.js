const { cancelOrder } = require('../../../src/services/cancelOrderService');
const { OrderError } = require('../../../src/services/orderService');

const ORDER_ID = '672c00000000000000000001';
const OWNER = '665f00000000000000000001';
const PRODUCT_A = '672b00000000000000000001';
const PRODUCT_B = '672b00000000000000000002';

const cancelledOrder = () => ({
  _id: ORDER_ID,
  user: OWNER,
  status: 'cancelled',
  items: [
    { product: PRODUCT_A, name: 'MacBook Air', unitPrice: 44999, quantity: 1 },
    { product: PRODUCT_B, name: 'AirPods Pro', unitPrice: 12999.5, quantity: 3 },
  ],
});

// Mimics findOneAndUpdate(...).lean() and findOne(...).select(...).lean()
function fakeOrderModel({ updated = null, existing = null } = {}) {
  return {
    findOneAndUpdate: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue(updated) }),
    findOne: jest.fn().mockReturnValue({
      select: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue(existing) }),
    }),
  };
}

const fakeStock = () => ({ increaseStockForOrder: jest.fn().mockResolvedValue(undefined) });

describe('cancelOrder', () => {
  test('cancels a processing order of its owner and returns it', async () => {
    // Arrange
    const OrderModel = fakeOrderModel({ updated: cancelledOrder() });
    const stock = fakeStock();

    // Act
    const order = await cancelOrder(ORDER_ID, OWNER, { OrderModel, stock });

    // Assert
    expect(order.status).toBe('cancelled');
    expect(OrderModel.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: ORDER_ID, user: OWNER, status: 'processing' },
      { $set: { status: 'cancelled' } },
      { new: true }
    );
  });

  test('puts the stock of every item back', async () => {
    // Arrange
    const OrderModel = fakeOrderModel({ updated: cancelledOrder() });
    const stock = fakeStock();

    // Act
    await cancelOrder(ORDER_ID, OWNER, { OrderModel, stock });

    // Assert
    expect(stock.increaseStockForOrder).toHaveBeenCalledWith([
      { productId: PRODUCT_A, quantity: 1 },
      { productId: PRODUCT_B, quantity: 3 },
    ]);
  });

  test('rejects an invalid order id with 400 before touching the database', async () => {
    // Arrange
    const OrderModel = fakeOrderModel();

    // Act
    const result = cancelOrder('not-an-id', OWNER, { OrderModel, stock: fakeStock() });

    // Assert
    await expect(result).rejects.toMatchObject({ status: 400 });
    expect(OrderModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  test('answers 404 when the order does not exist or belongs to someone else', async () => {
    // Arrange
    const OrderModel = fakeOrderModel({ updated: null, existing: null });
    const stock = fakeStock();

    // Act
    const result = cancelOrder(ORDER_ID, OWNER, { OrderModel, stock });

    // Assert
    await expect(result).rejects.toBeInstanceOf(OrderError);
    await expect(result).rejects.toMatchObject({ status: 404, message: 'Order not found' });
    expect(stock.increaseStockForOrder).not.toHaveBeenCalled();
  });

  test.each(['in-transit', 'delivered', 'cancelled'])(
    'answers 409 and keeps the stock when the order is %s',
    async (status) => {
      // Arrange
      const OrderModel = fakeOrderModel({ updated: null, existing: { _id: ORDER_ID, status } });
      const stock = fakeStock();

      // Act
      const result = cancelOrder(ORDER_ID, OWNER, { OrderModel, stock });

      // Assert
      await expect(result).rejects.toMatchObject({ status: 409 });
      expect(stock.increaseStockForOrder).not.toHaveBeenCalled();
    }
  );
});
