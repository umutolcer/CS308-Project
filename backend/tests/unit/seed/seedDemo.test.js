const { seedDemo, CUSTOMERS, DEMO_COMMENT } = require('../../../src/seed/seedDemo');

const product = { _id: 'p1', name: 'MacBook Air', price: 44999 };

function setup({ existingEmails = [], hasDelivered = false, hasComment = false, inStock = product } = {}) {
  let id = 0;
  const saved = [];
  const sort = jest.fn(async () => inStock);
  return {
    saved,
    sort,
    UserModel: {
      findOne: jest.fn(async ({ email }) => (existingEmails.includes(email) ? { _id: `old-${email}`, email, name: 'Old', homeAddress: 'Old address' } : null)),
      create: jest.fn(async (data) => ({ _id: `u${++id}`, ...data })),
    },
    ProductModel: { findOne: jest.fn(() => ({ sort })) },
    OrderModel: { exists: jest.fn(async () => hasDelivered), create: jest.fn(async (data) => data) },
    CommentModel: { exists: jest.fn(async () => hasComment), create: jest.fn(async (data) => data) },
    hashPassword: jest.fn(async (password) => `hash:${password}`),
    makePassword: jest.fn(() => `password-${id + 1}`),
    onCreated: jest.fn(async (entry) => saved.push(entry)),
  };
}

describe('seedDemo', () => {
  test('creates the two demo customers', async () => {
    // Arrange
    const deps = setup();

    // Act
    const report = await seedDemo(deps);

    // Assert
    expect(report.createdAccounts).toEqual(CUSTOMERS.map((c) => c.email));
    expect(deps.UserModel.create.mock.calls.map(([data]) => data.role)).toEqual(['customer', 'customer']);
  });

  test('stores only the password hash and hands each password over right after its account is created', async () => {
    // Arrange
    const deps = setup();

    // Act
    await seedDemo(deps);

    // Assert
    const first = deps.UserModel.create.mock.calls[0][0];
    expect(first.passwordHash).toBe('hash:password-1');
    expect(first.password).toBeUndefined();
    expect(deps.saved[0]).toEqual({ email: 'demo.customer@store.test', role: 'customer', password: 'password-1' });
    // The first password is saved before the second account is created
    expect(deps.onCreated.mock.invocationCallOrder[0]).toBeLessThan(deps.UserModel.create.mock.invocationCallOrder[1]);
  });

  test('keeps the first password when creating the second account fails', async () => {
    // Arrange
    const deps = setup();
    deps.UserModel.create.mockImplementationOnce(async (data) => ({ _id: 'u1', ...data }));
    deps.UserModel.create.mockRejectedValueOnce(new Error('database down'));

    // Act & Assert
    await expect(seedDemo(deps)).rejects.toThrow('database down');
    expect(deps.saved.map((entry) => entry.email)).toEqual(['demo.customer@store.test']);
  });

  test('adds a delivered order for the spare customer with a product in stock', async () => {
    // Arrange
    const deps = setup();

    // Act
    const report = await seedDemo(deps);

    // Assert
    const order = deps.OrderModel.create.mock.calls[0][0];
    expect(order).toMatchObject({
      user: 'u2',
      status: 'delivered',
      totalPrice: 44999,
      items: [{ product: 'p1', name: 'MacBook Air', unitPrice: 44999, quantity: 1 }],
      payment: { cardLast4: '4242' },
    });
    expect(deps.ProductModel.findOne).toHaveBeenCalledWith({ quantityInStock: { $gt: 0 } });
    expect(report.deliveredOrder).toBe('MacBook Air');
  });

  test('adds a pending comment on the delivered product', async () => {
    // Arrange
    const deps = setup();

    // Act
    await seedDemo(deps);

    // Assert
    const comment = deps.CommentModel.create.mock.calls[0][0];
    expect(comment).toEqual({ product: 'p1', user: 'u2', text: DEMO_COMMENT });
    expect(comment.status).toBeUndefined();
  });

  test('changes nothing when everything already exists', async () => {
    // Arrange
    const deps = setup({ existingEmails: CUSTOMERS.map((c) => c.email), hasDelivered: true });

    // Act
    const report = await seedDemo(deps);

    // Assert
    expect(deps.UserModel.create).not.toHaveBeenCalled();
    expect(deps.OrderModel.create).not.toHaveBeenCalled();
    expect(deps.CommentModel.create).not.toHaveBeenCalled();
    expect(deps.onCreated).not.toHaveBeenCalled();
    expect(report).toEqual({
      createdAccounts: [],
      existingAccounts: CUSTOMERS.map((c) => c.email),
      deliveredOrder: 'existing',
      pendingComment: 'existing',
    });
  });

  test('never changes an existing account', async () => {
    // Arrange
    const deps = setup({ existingEmails: ['spare.customer@store.test'] });

    // Act
    await seedDemo(deps);

    // Assert
    expect(deps.UserModel.create).toHaveBeenCalledTimes(1);
    expect(deps.OrderModel.create.mock.calls[0][0].user).toBe('old-spare.customer@store.test');
  });

  test('does not add a second comment from the spare customer', async () => {
    // Arrange
    const deps = setup({ hasComment: true });

    // Act
    const report = await seedDemo(deps);

    // Assert
    expect(deps.CommentModel.create).not.toHaveBeenCalled();
    expect(report.pendingComment).toBe('existing');
  });

  test('explains what to do when no product is in stock', async () => {
    // Arrange
    const deps = setup({ inStock: null });

    // Act & Assert
    await expect(seedDemo(deps)).rejects.toThrow('Run npm run seed first');
    expect(deps.OrderModel.create).not.toHaveBeenCalled();
  });
});
