// The SMTP settings are mocked, so no real mail is ever sent
jest.mock('../../../src/services/invoiceEmail', () => ({
  readSmtpConfig: () => ({ from: 'store@example.com', options: {} }),
}));
const { notifyWishlists } = require('../../../src/services/discountEmail');

const A = { _id: 'p1', name: 'MacBook Air', price: 800, listPrice: 1000, discountRate: 20 };
const B = { _id: 'p2', name: 'AirPods Pro', price: 90, listPrice: 100, discountRate: 10 };

function setup({ entries, users, sendMail = jest.fn().mockResolvedValue({}) }) {
  return {
    WishlistModel: { find: jest.fn(() => ({ lean: jest.fn().mockResolvedValue(entries) })) },
    UserModel: {
      find: jest.fn(() => ({ select: () => ({ lean: jest.fn().mockResolvedValue(users) }) })),
    },
    createTransport: jest.fn(() => ({ sendMail })),
    sendMail,
  };
}

const ada = { _id: 'u1', name: 'Ada', email: 'ada@example.com' };
const bob = { _id: 'u2', name: 'Bob', email: 'bob@example.com' };

describe('notifyWishlists', () => {
  test('sends one email per customer with only their own products', async () => {
    // Arrange
    const deps = setup({
      entries: [
        { user: 'u1', product: 'p1' },
        { user: 'u1', product: 'p2' },
        { user: 'u2', product: 'p2' },
      ],
      users: [ada, bob],
    });

    // Act
    const count = await notifyWishlists([A, B], deps);

    // Assert
    expect(count).toBe(2);
    expect(deps.sendMail).toHaveBeenCalledTimes(2);
    const [first, second] = deps.sendMail.mock.calls.map(([mail]) => mail);
    expect(first.to).toEqual({ address: 'ada@example.com' });
    expect(first.text).toContain('MacBook Air: 800 TL (was 1000 TL, 20% off)');
    expect(first.text).toContain('AirPods Pro');
    expect(second.text).not.toContain('MacBook Air');
  });

  test('sends nothing when no product became cheaper', async () => {
    const deps = setup({ entries: [], users: [] });

    expect(await notifyWishlists([], deps)).toBe(0);
    expect(deps.WishlistModel.find).not.toHaveBeenCalled();
  });

  test('sends nothing when no wish list has the product', async () => {
    const deps = setup({ entries: [], users: [] });

    expect(await notifyWishlists([A], deps)).toBe(0);
    expect(deps.createTransport).not.toHaveBeenCalled();
  });

  test('keeps sending when one email fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const sendMail = jest.fn().mockRejectedValueOnce(new Error('smtp')).mockResolvedValue({});
    const deps = setup({
      entries: [
        { user: 'u1', product: 'p1' },
        { user: 'u2', product: 'p1' },
      ],
      users: [ada, bob],
      sendMail,
    });

    expect(await notifyWishlists([A], deps)).toBe(1);
    expect(sendMail).toHaveBeenCalledTimes(2);
  });
});
