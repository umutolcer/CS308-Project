const mongoose = require('mongoose');
const Order = require('../../../src/models/Order');
const User = require('../../../src/models/User');
const { cancelOrder } = require('../../../src/services/cancelOrderService');
const { listDeliveries } = require('../../../src/services/deliveryService');
const { listMyOrders } = require('../../../src/services/myOrdersService');
const { decryptText, encryptText, isEncrypted } = require('../../../src/utils/fieldEncryption');

// The real models with a fake collection behind them, so these tests see exactly
// what Mongoose sends to the database and what it makes of the stored records.
const ADDRESS = 'Orta Mahalle, Tuzla, İstanbul';
let stored;

function fakeCollection(Model) {
  const methods = {
    insertOne: async (doc) => {
      stored = doc;
      return { acknowledged: true, insertedId: doc._id };
    },
    updateOne: async (_filter, update) => {
      Object.assign(stored, update.$set);
      return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
    },
    findOne: async () => stored && { ...stored },
    find: () => ({ toArray: async () => (stored ? [{ ...stored }] : []) }),
    findOneAndUpdate: async (_filter, update) => {
      Object.assign(stored, update.$set);
      return { ...stored };
    },
  };
  for (const [name, method] of Object.entries(methods)) {
    jest.spyOn(Model.collection, name).mockImplementation(method);
  }
}

const newUser = () => ({ name: 'Ada', email: 'ada@example.com', homeAddress: ` ${ADDRESS} `, passwordHash: 'hash' });
const newOrder = () => ({
  user: new mongoose.Types.ObjectId(),
  items: [{ product: new mongoose.Types.ObjectId(), name: 'Laptop', unitPrice: 100, quantity: 1 }],
  totalPrice: 100,
  deliveryAddress: ADDRESS,
  payment: { cardLast4: '4242', transactionId: 'txn_1' },
});

beforeEach(() => {
  stored = null;
  fakeCollection(User);
  fakeCollection(Order);
});

afterEach(() => jest.restoreAllMocks());

describe('writing', () => {
  test('a new user is stored with an encrypted address, but the code sees the plain one', async () => {
    const user = await User.create(newUser());

    expect(isEncrypted(stored.homeAddress)).toBe(true);
    expect(decryptText(stored.homeAddress)).toBe(ADDRESS);
    expect(user.homeAddress).toBe(ADDRESS);
    expect(user.toJSON().homeAddress).toBe(ADDRESS);
    expect(stored.name).toBe('Ada');
  });

  test('a new order is stored with an encrypted address', async () => {
    const order = await Order.create(newOrder());

    expect(decryptText(stored.deliveryAddress)).toBe(ADDRESS);
    expect(stored.deliveryAddress).not.toContain('Tuzla');
    expect(JSON.parse(JSON.stringify({ order })).order.deliveryAddress).toBe(ADDRESS);
  });

  test.each([
    ['save', async () => {
      const user = await User.findOne({});
      user.homeAddress = 'Kadikoy';
      await user.save();
    }],
    ['findOneAndUpdate', () => User.findOneAndUpdate({}, { $set: { homeAddress: 'Kadikoy' } })],
    ['findByIdAndUpdate without $set', () => User.findByIdAndUpdate(stored._id, { homeAddress: 'Kadikoy' })],
    ['updateOne', () => User.updateOne({}, { homeAddress: 'Kadikoy' })],
  ])('a changed address is encrypted once with %s', async (_name, change) => {
    await User.create(newUser());

    await change();

    expect(isEncrypted(stored.homeAddress)).toBe(true);
    expect(decryptText(stored.homeAddress)).toBe('Kadikoy');
  });

  test('saving another field leaves the stored address alone', async () => {
    await User.create(newUser());
    const before = stored.homeAddress;

    const user = await User.findOne({});
    user.name = 'Ada L.';
    await user.save();

    expect(stored).toMatchObject({ name: 'Ada L.', homeAddress: before });
  });

  test('an address that only looks encrypted is stored and shown as it was typed', async () => {
    const user = await User.create({ ...newUser(), homeAddress: 'enc:v1:abc' });

    expect(user.homeAddress).toBe('enc:v1:abc');
    expect(decryptText(stored.homeAddress)).toBe('enc:v1:abc');
  });

  test('the password hash still stays out of the JSON', async () => {
    const json = (await User.create(newUser())).toJSON();

    expect(json).not.toHaveProperty('passwordHash');
    expect(json).not.toHaveProperty('id');
  });
});

describe('reading', () => {
  test.each([
    ['encrypted', () => encryptText(ADDRESS)],
    ['old plain', () => ADDRESS],
  ])('an %s address is plain in documents and in lean results', async (_name, value) => {
    stored = { _id: new mongoose.Types.ObjectId(), ...newOrder(), deliveryAddress: value() };

    expect((await Order.findOne({})).deliveryAddress).toBe(ADDRESS);
    expect((await Order.find({}))[0].deliveryAddress).toBe(ADDRESS);
    expect((await Order.findOne({}).lean()).deliveryAddress).toBe(ADDRESS);
    expect((await Order.find({}).lean())[0].deliveryAddress).toBe(ADDRESS);
  });

  test('no result and a result without the address are fine', async () => {
    await expect(Order.findOne({}).lean()).resolves.toBeNull();
    await expect(Order.find({}).lean()).resolves.toEqual([]);

    stored = { _id: new mongoose.Types.ObjectId(), status: 'processing' };
    await expect(Order.findOne({}).select('status').lean()).resolves.not.toHaveProperty('deliveryAddress');
  });

  test('the delivery list, the order history and a cancelled order show the plain address', async () => {
    const order = await Order.create(newOrder());

    expect((await listDeliveries())[0].deliveryAddress).toBe(ADDRESS);
    expect((await listMyOrders(String(order.user)))[0].deliveryAddress).toBe(ADDRESS);
    const cancelled = await cancelOrder(String(order._id), String(order.user), {
      stock: { increaseStockForOrder: jest.fn() },
    });
    expect(cancelled.deliveryAddress).toBe(ADDRESS);
    expect(isEncrypted(stored.deliveryAddress)).toBe(true);
  });
});
