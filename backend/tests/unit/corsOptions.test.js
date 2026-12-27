const request = require('supertest');
const app = require('../../src/app');
const { getAllowedOrigins } = require('../../src/config/corsOptions');

describe('getAllowedOrigins', () => {
  test.each([undefined, '', ' , '])('uses the local website when CLIENT_ORIGIN is %p', (value) => {
    expect(getAllowedOrigins({ CLIENT_ORIGIN: value })).toEqual(['http://localhost:5173']);
  });

  test('reads several addresses and ignores spaces and a slash at the end', () => {
    expect(getAllowedOrigins({ CLIENT_ORIGIN: 'https://shop.test/ , http://localhost:5173' })).toEqual([
      'https://shop.test',
      'http://localhost:5173',
    ]);
  });
});

describe('requests from other websites', () => {
  test('lets the shop website read the answer', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');

    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  test('does not let another website read the answer', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'https://evil.test');

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('does not allow another website to send JSON or a login token', async () => {
    const res = await request(app)
      .options('/api/orders')
      .set('Origin', 'https://evil.test')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization,content-type');

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
