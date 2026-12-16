const router = require('../../src/routes/categoryRoutes');
const Category = require('../../src/models/Category');
const Product = require('../../src/models/Product');
jest.mock('../../src/models/Category', () => ({ create: jest.fn(), findByIdAndDelete: jest.fn() }));
jest.mock('../../src/models/Product', () => ({ exists: jest.fn() }));
const jwt = require('jsonwebtoken');
const id = '665f00000000000000000001';
const secret = process.env.JWT_SECRET;
beforeAll(() => { process.env.JWT_SECRET = 'unit-test'; });
afterAll(() => {
  if (secret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = secret;
});
beforeEach(() => jest.clearAllMocks());

function call(method, url, role, body) {
  const headers = {};
  if (role) headers.authorization = 'Bearer ' + jwt.sign({ sub: id, role }, process.env.JWT_SECRET);
  return new Promise((resolve, reject) => {
    const res = {
      status(code) { this.code = code; return this; },
      set() { return this; },
      json(data) { resolve({ code: this.code || 200, data }); },
      end() { resolve({ code: this.code }); },
    };
    router.handle({ method, url, headers, body, query: body }, res,
      err => reject(err || new Error('No matching route')));
  });
}

const manager = 'product_manager';
test.each([[null, 401], ['customer', 403], ['sales_manager', 403], ['support_agent', 403]])(
  'blocks category writes for %s', async (role, code) => {
    expect((await call('POST', '/', role)).code).toBe(code);
    expect((await call('DELETE', '/' + id, role)).code).toBe(code);
  });
test('only saves the trimmed name', async () => {
  Category.create.mockResolvedValue({ name: 'Audio' });
  expect((await call('POST', '/', manager, { name: ' Audio ', extra: true })).code).toBe(201);
  expect(Category.create).toHaveBeenCalledWith({ name: 'Audio' });
});
test('rejects blank and duplicate names', async () => {
  expect((await call('POST', '/', manager, { name: ' ' })).code).toBe(400);
  Category.create.mockRejectedValueOnce({ code: 11000 });
  expect((await call('POST', '/', manager, { name: 'Audio' })).code).toBe(409);
});
test('keeps nonempty categories', async () => {
  Product.exists.mockResolvedValueOnce({ _id: id });
  expect((await call('DELETE', '/' + id, manager)).code).toBe(409);
  expect(Product.exists).toHaveBeenCalledWith({ category: id });
  expect(Category.findByIdAndDelete).not.toHaveBeenCalled();
});
test('handles invalid, missing and empty categories', async () => {
  expect((await call('DELETE', '/bad', manager)).code).toBe(400);
  Category.findByIdAndDelete.mockResolvedValueOnce(null).mockResolvedValueOnce({ _id: id });
  expect((await call('DELETE', '/' + id, manager)).code).toBe(404);
  expect((await call('DELETE', '/' + id, manager)).code).toBe(204);
});
