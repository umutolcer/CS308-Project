const request = require('supertest');

// The database layer is mocked, so these tests never connect to MongoDB
jest.mock('../../src/models/User');
const User = require('../../src/models/User');
const app = require('../../src/app');

const validBody = () => ({
  name: 'Umut Olcer',
  email: 'umut@example.com',
  homeAddress: 'Tuzla, Istanbul',
  password: 'password123',
});

const register = (extra) =>
  request(app)
    .post('/api/auth/register')
    .send({ ...validBody(), ...extra });

describe('tax ID at registration', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    User.findOne.mockResolvedValue(null);
    User.create.mockImplementation(async (data) => ({ ...data, toJSON: () => ({ ...data, passwordHash: undefined }) }));
  });

  test.each(['1234567890', '12345678901'])('saves the tax ID %s and returns it', async (taxId) => {
    // Act
    const res = await register({ taxId });

    // Assert
    expect(res.status).toBe(201);
    expect(res.body.user.taxId).toBe(taxId);
    expect(User.create.mock.calls[0][0].taxId).toBe(taxId);
  });

  test('removes spaces around the tax ID', async () => {
    // Act
    await register({ taxId: '  1234567890 ' });

    // Assert
    expect(User.create.mock.calls[0][0].taxId).toBe('1234567890');
  });

  test.each([undefined, ''])('registers without a tax ID when it is %p', async (taxId) => {
    // Act
    const res = await register({ taxId });

    // Assert
    expect(res.status).toBe(201);
    expect(User.create.mock.calls[0][0].taxId).toBeUndefined();
  });

  test.each(['123456789', '123456789012', '12345abcde', '12345 67890', '   ', 1234567890, null, {}])(
    'rejects the tax ID %p with 400',
    async (taxId) => {
      // Act
      const res = await register({ taxId });

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Tax ID must be 10 or 11 digits' });
      expect(User.create).not.toHaveBeenCalled();
    }
  );
});
