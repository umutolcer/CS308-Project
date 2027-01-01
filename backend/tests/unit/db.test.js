jest.mock('mongoose', () => ({
  connect: jest.fn(),
  connection: { on: jest.fn(), collection: jest.fn(), host: 'cluster0.example.net', name: 'store' },
}));

const mongoose = require('mongoose');
const connectDB = require('../../src/config/db');

const { encryptText } = require('../../src/utils/fieldEncryption');

// The first encrypted home address in the database, or null when there is none
const storedAddress = (homeAddress) => mongoose.connection.collection.mockReturnValue({
  findOne: jest.fn().mockResolvedValue(homeAddress && { homeAddress }),
});

describe('connectDB', () => {
  beforeEach(() => {
    mongoose.connect.mockReset();
    storedAddress(null);
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('connects with the given uri and logs success', async () => {
    // Arrange
    mongoose.connect.mockResolvedValue(mongoose);

    // Act
    const result = await connectDB('mongodb+srv://user:pass@cluster0.example.net/store');

    // Assert
    expect(mongoose.connect).toHaveBeenCalledWith('mongodb+srv://user:pass@cluster0.example.net/store');
    expect(result).toBe(mongoose.connection);
    expect(console.log).toHaveBeenCalledWith('MongoDB connected: cluster0.example.net/store');
  });

  test('missing uri throws without trying to connect', async () => {
    // Act & Assert
    await expect(connectDB('')).rejects.toThrow('MONGODB_URI is not set');
    expect(mongoose.connect).not.toHaveBeenCalled();
  });

  test('connection failure logs a clear message and rethrows', async () => {
    // Arrange
    mongoose.connect.mockRejectedValue(new Error('bad auth'));

    // Act & Assert
    await expect(connectDB('mongodb://localhost/store')).rejects.toThrow('bad auth');
    expect(console.error).toHaveBeenCalledWith('MongoDB connection failed: bad auth');
  });

  test('starts when the key can read the addresses of this database', async () => {
    mongoose.connect.mockResolvedValue(mongoose);
    storedAddress(encryptText('Tuzla, Istanbul'));

    await expect(connectDB('mongodb://localhost/store')).resolves.toBe(mongoose.connection);
  });

  test('stops when the addresses were encrypted with another key', async () => {
    mongoose.connect.mockResolvedValue(mongoose);
    storedAddress(encryptText('Tuzla, Istanbul'));
    jest.replaceProperty(process, 'env', {
      ...process.env, DATA_ENCRYPTION_KEY: Buffer.alloc(32, 9).toString('base64'),
    });

    await expect(connectDB('mongodb://localhost/store')).rejects.toThrow('is not the key of this database');
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('Ask the team for the shared key'));
  });

  test('stops before connecting when the key is missing', async () => {
    jest.replaceProperty(process, 'env', { ...process.env, DATA_ENCRYPTION_KEY: '' });

    await expect(connectDB('mongodb://localhost/store')).rejects.toThrow('DATA_ENCRYPTION_KEY is not set');
    expect(mongoose.connect).not.toHaveBeenCalled();
  });

  test('failure log does not leak the connection string', async () => {
    // Arrange
    const uri = 'mongodb+srv://user:secretpass@cluster0.example.net/store';
    mongoose.connect.mockRejectedValue(new Error('bad auth'));

    // Act
    await connectDB(uri).catch(() => {});

    // Assert
    const logged = console.error.mock.calls.flat().join(' ');
    expect(logged).not.toContain('secretpass');
  });
});
