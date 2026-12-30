const { convertAddresses } = require('../../../src/services/addressEncryption');
const { decryptText, encryptText, isEncrypted } = require('../../../src/utils/fieldEncryption');

let data;
let beforeUpdate;

// Understands only the filters that convertAddresses uses
function matches(row, filter) {
  return Object.entries(filter).every(([field, rule]) => {
    const value = row[field];
    if (typeof rule !== 'object') return value === rule;
    if (rule.$regex) return new RegExp(rule.$regex).test(value);
    return typeof value === 'string' && !new RegExp(rule.$not.$regex).test(value);
  });
}

const connection = {
  collection: (name) => ({
    find: (filter) => ({ toArray: async () => data[name].filter((row) => matches(row, filter)).map((row) => ({ ...row })) }),
    updateOne: async (filter, { $set }) => {
      beforeUpdate(filter);
      const row = data[name].find((item) => matches(item, filter));
      if (row) Object.assign(row, $set);
      return { modifiedCount: row ? 1 : 0 };
    },
  }),
};

beforeEach(() => {
  beforeUpdate = () => {};
  data = {
    users: [
      { _id: 'u1', homeAddress: 'Tuzla' },
      { _id: 'u2', homeAddress: encryptText('Kadikoy') },
    ],
    orders: [{ _id: 'o1', deliveryAddress: 'Tuzla' }, { _id: 'o2' }],
  };
});

test('without apply it only counts', async () => {
  const before = structuredClone(data);
  const backup = jest.fn();

  await expect(convertAddresses(connection, { backup })).resolves.toEqual([
    { collection: 'users', field: 'homeAddress', found: 1, changed: 0 },
    { collection: 'orders', field: 'deliveryAddress', found: 1, changed: 0 },
  ]);
  expect(data).toEqual(before);
  expect(backup).not.toHaveBeenCalled();
});

test('with apply it encrypts only the plain addresses, and a second run finds nothing', async () => {
  const kadikoy = data.users[1].homeAddress;

  const report = await convertAddresses(connection, { apply: true });

  expect(report.map((line) => line.changed)).toEqual([1, 1]);
  expect(isEncrypted(data.users[0].homeAddress)).toBe(true);
  expect(decryptText(data.users[0].homeAddress)).toBe('Tuzla');
  expect(data.users[1].homeAddress).toBe(kadikoy);
  expect(data.orders[1]).toEqual({ _id: 'o2' });
  expect((await convertAddresses(connection, { apply: true })).map((line) => line.found)).toEqual([0, 0]);
});

test('the old values of a collection are in the backup before that collection changes', async () => {
  const backup = jest.fn(async ([{ collection, ...row }]) => {
    expect(data[collection][0]).toEqual(row);
  });

  await convertAddresses(connection, { apply: true, backup });

  expect(backup.mock.calls.flat(2)).toEqual([
    { collection: 'users', _id: 'u1', homeAddress: 'Tuzla' },
    { collection: 'orders', _id: 'o1', deliveryAddress: 'Tuzla' },
  ]);
});

test('a failed backup stops it before the first change', async () => {
  const backup = jest.fn().mockRejectedValue(new Error('disk full'));

  await expect(convertAddresses(connection, { apply: true, backup })).rejects.toThrow('disk full');
  expect(data.users[0].homeAddress).toBe('Tuzla');
});

test('an address the user changes in the meantime is not overwritten', async () => {
  beforeUpdate = ({ _id }) => {
    if (_id === 'u1') data.users[0].homeAddress = 'Besiktas';
  };

  const report = await convertAddresses(connection, { apply: true });

  expect(data.users[0].homeAddress).toBe('Besiktas');
  expect(report[0]).toMatchObject({ found: 1, changed: 0 });
});

test('undo turns every encrypted address back into plain text', async () => {
  await convertAddresses(connection, { apply: true });

  await convertAddresses(connection, { apply: true, undo: true });

  expect(data.users.map((user) => user.homeAddress)).toEqual(['Tuzla', 'Kadikoy']);
  expect(data.orders[0].deliveryAddress).toBe('Tuzla');
});
