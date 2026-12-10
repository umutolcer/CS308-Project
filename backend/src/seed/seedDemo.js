/*
 * Demo data for the Progress Demo (SCRUM-78).
 *
 * - Two customer accounts: one for the live checkout, one spare
 * - On the spare account, one delivered order, so rating and commenting can be
 *   shown without waiting for a product manager to move an order forward
 * - One pending comment on that product, so the comment approval page is not empty
 *
 * Running it again changes nothing that already exists: accounts are found by
 * email, and the order and comment are only added when the spare account has no
 * delivered order yet. Dependencies are injected so unit tests never touch a
 * real database.
 */
const CUSTOMERS = [
  { key: 'demo', name: 'Demo Customer', email: 'demo.customer@store.test', homeAddress: 'Orta Mahalle, Universite Caddesi No:27, Tuzla, Istanbul' },
  { key: 'spare', name: 'Spare Customer', email: 'spare.customer@store.test', homeAddress: 'Kadikoy, Istanbul' },
];

const DEMO_COMMENT = 'Arrived quickly and works well. The battery lasts all day.';

async function findOrCreateCustomer(account, { UserModel, hashPassword, makePassword, onCreated }) {
  const found = await UserModel.findOne({ email: account.email });
  if (found) return { user: found, created: false };

  const password = makePassword();
  const user = await UserModel.create({
    name: account.name,
    email: account.email,
    homeAddress: account.homeAddress,
    role: 'customer',
    passwordHash: await hashPassword(password),
  });
  // Saved right away, so a later failure cannot lose the password of an account that exists
  await onCreated({ email: account.email, role: 'customer', password });
  return { user, created: true };
}

async function seedDemo({ UserModel, ProductModel, OrderModel, CommentModel, hashPassword, makePassword, onCreated }) {
  const deps = { UserModel, hashPassword, makePassword, onCreated };
  const report = { createdAccounts: [], existingAccounts: [], deliveredOrder: 'existing', pendingComment: 'existing' };

  const users = {};
  for (const account of CUSTOMERS) {
    const { user, created } = await findOrCreateCustomer(account, deps);
    users[account.key] = user;
    (created ? report.createdAccounts : report.existingAccounts).push(account.email);
  }

  const spare = users.spare;
  if (await OrderModel.exists({ user: spare._id, status: 'delivered' })) return report;

  // A product that is in stock, so the demo can also buy it again
  const product = await ProductModel.findOne({ quantityInStock: { $gt: 0 } }).sort({ _id: 1 });
  if (!product) throw new Error('Run npm run seed first: there is no product in stock');

  await OrderModel.create({
    user: spare._id,
    customerName: spare.name,
    items: [{ product: product._id, name: product.name, unitPrice: product.price, quantity: 1 }],
    totalPrice: product.price,
    deliveryAddress: spare.homeAddress,
    status: 'delivered',
    payment: { cardLast4: '4242', transactionId: `demo-seed-${spare._id}` },
  });
  report.deliveredOrder = product.name;

  if (!(await CommentModel.exists({ user: spare._id, product: product._id }))) {
    await CommentModel.create({ product: product._id, user: spare._id, text: DEMO_COMMENT });
    report.pendingComment = product.name;
  }

  return report;
}

module.exports = { seedDemo, CUSTOMERS, DEMO_COMMENT };
