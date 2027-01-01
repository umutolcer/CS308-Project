const express = require('express');
const request = require('supertest');
const bcrypt = require('bcryptjs');

// The database layer is mocked, so these tests never connect to MongoDB
jest.mock('../../src/models/User');
const User = require('../../src/models/User');
const app = require('../../src/app');
const { createLoginLimiter, MAX_FAILED_LOGINS } = require('../../src/middleware/loginLimiter');

// A small app whose login always answers with the given status
function buildApp(statusFor, options) {
  const testApp = express();
  testApp.use(express.json());
  testApp.post('/login', createLoginLimiter({ limit: 2, ...options }), (req, res) => {
    res.status(statusFor(req.body)).json({});
  });
  return testApp;
}

const passwordCheck = (body) => (body.password === 'right' ? 200 : 401);
const attempt = (testApp, body) => request(testApp).post('/login').send(body);

describe('login limiter', () => {
  test('blocks the account after too many wrong passwords, even with the right one', async () => {
    const testApp = buildApp(passwordCheck);
    await attempt(testApp, { email: 'a@test.com', password: 'x' });
    await attempt(testApp, { email: 'a@test.com', password: 'y' });

    const res = await attempt(testApp, { email: 'a@test.com', password: 'right' });

    expect(res.status).toBe(429);
    expect(res.body).toEqual({ error: 'Too many failed logins. Please try again in 15 minutes.' });
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });

  test('treats different spellings of one email as the same account', async () => {
    const testApp = buildApp(passwordCheck);
    await attempt(testApp, { email: 'a@test.com', password: 'x' });
    await attempt(testApp, { email: ' A@Test.com ', password: 'x' });

    expect((await attempt(testApp, { email: 'a@test.com', password: 'x' })).status).toBe(429);
  });

  test('does not block another account from the same address', async () => {
    const testApp = buildApp(passwordCheck);
    await attempt(testApp, { email: 'a@test.com', password: 'x' });
    await attempt(testApp, { email: 'a@test.com', password: 'x' });

    expect((await attempt(testApp, { email: 'b@test.com', password: 'right' })).status).toBe(200);
  });

  test('never counts successful logins', async () => {
    const testApp = buildApp(passwordCheck);
    for (let i = 0; i < 5; i += 1) {
      expect((await attempt(testApp, { email: 'a@test.com', password: 'right' })).status).toBe(200);
    }
  });

  test('does not count server errors', async () => {
    const testApp = buildApp(() => 500);
    for (let i = 0; i < 4; i += 1) {
      expect((await attempt(testApp, { email: 'a@test.com', password: 'x' })).status).toBe(500);
    }
  });

  test('allows new attempts when the window is over', async () => {
    const testApp = buildApp(passwordCheck, { limit: 1, windowMs: 300 });
    await attempt(testApp, { email: 'a@test.com', password: 'x' });
    expect((await attempt(testApp, { email: 'a@test.com', password: 'right' })).status).toBe(429);

    await new Promise((resolve) => setTimeout(resolve, 400));

    expect((await attempt(testApp, { email: 'a@test.com', password: 'right' })).status).toBe(200);
  });

  test('handles a login without an email', async () => {
    expect((await attempt(buildApp(passwordCheck), {})).status).toBe(401);
  });
});

describe('POST /api/auth/login', () => {
  test('answers 429 without checking the password after the limit', async () => {
    User.findOne.mockResolvedValue({ passwordHash: bcrypt.hashSync('password123', 4) });
    const login = () => request(app)
      .post('/api/auth/login')
      .send({ email: 'limit@example.com', password: 'wrong' });

    for (let i = 0; i < MAX_FAILED_LOGINS; i += 1) {
      expect((await login()).status).toBe(401);
    }
    User.findOne.mockClear();

    expect((await login()).status).toBe(429);
    expect(User.findOne).not.toHaveBeenCalled();
  });
});
