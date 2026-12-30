const request = require('supertest');
const jwt = require('jsonwebtoken');
const Wishlist = require('../../src/models/Wishlist');
const Product = require('../../src/models/Product');
const User = require('../../src/models/User');
const app = require('../../src/app');

const path = '/api/wishlist';
const alice = '671a00000000000000000001';
const bob = '671a00000000000000000002';
const productId = '672b00000000000000000001';
const secret = 'wishlist-test-only';
const previousSecret = process.env.JWT_SECRET;

function auth(id = alice, role = 'customer') {
  return 'Bearer ' + jwt.sign({ role }, secret, { subject: id, expiresIn: '1h' });
}

beforeAll(() => { process.env.JWT_SECRET = secret; });
afterAll(() => {
  if (previousSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = previousSecret;
});

let query;
beforeEach(() => {
  jest.spyOn(User, 'exists').mockResolvedValue({ _id: alice });
  jest.spyOn(Product, 'exists').mockResolvedValue({ _id: productId });
  query = {
    sort: jest.fn().mockReturnThis(),
    populate: jest.fn().mockReturnThis(),
    lean: jest.fn().mockResolvedValue([]),
  };
  jest.spyOn(Wishlist, 'find').mockReturnValue(query);
  jest.spyOn(Wishlist, 'create').mockResolvedValue({});
  jest.spyOn(Wishlist, 'deleteOne').mockResolvedValue({ deletedCount: 1 });
});
afterEach(() => jest.restoreAllMocks());

test('requires both references and a unique customer/product pair', () => {
  const errors = new Wishlist().validateSync().errors;
  expect(errors.user.kind).toBe('required');
  expect(errors.product.kind).toBe('required');
  expect(Wishlist.schema.indexes()).toContainEqual([
    { user: 1, product: 1 }, expect.objectContaining({ unique: true }),
  ]);
});

describe.each([['get', path], ['post', path], ['delete', path + '/' + productId]])(
  '%s %s', (method, url) => {
    test('requires authentication', async () => {
      await request(app)[method](url).expect(401);
      expect(User.exists).not.toHaveBeenCalled();
    });
    test.each(['product_manager', 'sales_manager', 'support_agent'])('blocks %s', async role => {
      await request(app)[method](url).set('Authorization', auth(alice, role)).expect(403);
      expect(User.exists).not.toHaveBeenCalled();
    });
  }
);

test('rejects a malformed subject and a deleted account', async () => {
  await request(app).get(path).set('Authorization', auth('bad')).expect(401);
  expect(User.exists).not.toHaveBeenCalled();
  User.exists.mockResolvedValueOnce(null);
  await request(app).get(path).set('Authorization', auth()).expect(401);
  expect(User.exists).toHaveBeenCalledWith({ _id: alice, role: 'customer' });
  expect(Wishlist.find).not.toHaveBeenCalled();
});

test('lists only the signed-in customer’s items and keeps sold-out products', async () => {
  query.lean.mockResolvedValueOnce([{ product: null }, { product: {
    _id: productId, name: 'Tablet', price: 50, imageUrl: '/tablet', quantityInStock: 0, cost: 30,
  } }]);
  const res = await request(app).get(path).query({ user: bob }).set('Authorization', auth()).expect(200);
  expect(Wishlist.find).toHaveBeenCalledWith({ user: alice });
  expect(res.body.items).toEqual([
    { productId, name: 'Tablet', price: 50, imageUrl: '/tablet', quantityInStock: 0 },
  ]);
  await request(app).get(path).set('Authorization', auth(bob)).expect(200, { items: [] });
  expect(Wishlist.find).toHaveBeenLastCalledWith({ user: bob });
});

test('saves the product for the token owner, ignoring a supplied user', async () => {
  await request(app).post(path).set('Authorization', auth())
    .send({ productId, user: bob }).expect(201, { productId });
  expect(Product.exists).toHaveBeenCalledWith({ _id: productId });
  expect(Wishlist.create).toHaveBeenCalledWith({ user: alice, product: productId });
});

test('a duplicate key means the product is already saved', async () => {
  Wishlist.create.mockRejectedValueOnce({ code: 11000 });
  await request(app).post(path).set('Authorization', auth()).send({ productId }).expect(200, { productId });
});

test('rejects a missing product', async () => {
  Product.exists.mockResolvedValueOnce(null);
  await request(app).post(path).set('Authorization', auth()).send({ productId }).expect(404);
  expect(Wishlist.create).not.toHaveBeenCalled();
});

test('rejects invalid product ids before database writes', async () => {
  await request(app).post(path).set('Authorization', auth()).send({}).expect(400);
  await request(app).post(path).set('Authorization', auth()).send({ productId: {} }).expect(400);
  await request(app).delete(path + '/bad').set('Authorization', auth()).expect(400);
  expect(Wishlist.create).not.toHaveBeenCalled();
  expect(Wishlist.deleteOne).not.toHaveBeenCalled();
});

test('deletes by path id and token owner only, including repeated deletes', async () => {
  const url = path + '/' + productId;
  await request(app).delete(url).set('Authorization', auth(bob))
    .send({ user: alice, productId: alice }).expect(204);
  expect(Wishlist.deleteOne).toHaveBeenCalledWith({ user: bob, product: productId });
  Wishlist.deleteOne.mockResolvedValueOnce({ deletedCount: 0 });
  await request(app).delete(url).set('Authorization', auth(bob)).expect(204);
  expect(Wishlist.deleteOne).toHaveBeenLastCalledWith({ user: bob, product: productId });
});
