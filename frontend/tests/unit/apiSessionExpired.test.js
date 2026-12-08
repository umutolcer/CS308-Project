import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { apiGet, apiPost, apiPut } from '../../src/api/client';
import { onSessionExpired } from '../../src/auth/sessionEvents';
import { setToken } from '../../src/auth/tokenStorage';

function answer(status, whileRunning = () => {}) {
  vi.stubGlobal('fetch', vi.fn(async () => {
    whileRunning();
    return { ok: status < 400, status, json: async () => ({ error: 'Invalid or expired token' }) };
  }));
}

describe('expired session', () => {
  let listener;
  let stop;

  beforeEach(() => {
    localStorage.clear();
    listener = vi.fn();
    stop = onSessionExpired(listener);
  });

  afterEach(() => {
    stop();
    vi.unstubAllGlobals();
  });

  test.each([
    ['GET', () => apiGet('/cart')],
    ['POST', () => apiPost('/orders', {})],
    ['PUT', () => apiPut('/cart', {})],
  ])('a 401 on %s with a token is reported once and still throws', async (_method, send) => {
    setToken('old');
    answer(401);

    await expect(send()).rejects.toMatchObject({ status: 401 });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test('a failed login is not an expired session', async () => {
    setToken('old');
    answer(401);

    await expect(apiPost('/auth/login', {})).rejects.toMatchObject({ status: 401 });
    expect(listener).not.toHaveBeenCalled();
  });

  test('a 401 for a guest is not an expired session', async () => {
    answer(401);

    await expect(apiGet('/cart')).rejects.toMatchObject({ status: 401 });
    expect(listener).not.toHaveBeenCalled();
  });

  test.each([400, 403, 404, 500])('a %i is not an expired session', async (status) => {
    setToken('valid');
    answer(status);

    await expect(apiGet('/cart')).rejects.toMatchObject({ status });
    expect(listener).not.toHaveBeenCalled();
  });

  test('a late answer for an old token does not end the new session', async () => {
    setToken('old');
    answer(401, () => setToken('new'));

    await expect(apiGet('/cart')).rejects.toMatchObject({ status: 401 });
    expect(listener).not.toHaveBeenCalled();
  });

  test('a listener that was removed is not called', async () => {
    stop();
    setToken('old');
    answer(401);

    await expect(apiGet('/cart')).rejects.toMatchObject({ status: 401 });
    expect(listener).not.toHaveBeenCalled();
  });
});
