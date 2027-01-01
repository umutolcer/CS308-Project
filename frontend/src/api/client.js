import { notifySessionExpired } from '../auth/sessionEvents';
import { getToken } from '../auth/tokenStorage';

// Adds "Authorization: Bearer <token>" when the user is logged in
function withAuth(headers) {
  const token = getToken();
  return token ? { ...headers, Authorization: `Bearer ${token}` } : headers;
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

// A 401 on a request that carried a token means the token expired or was rejected.
// A failed login is also a 401, but it says nothing about the session. A token that
// changed while the request was running belongs to a new session, so leave it alone.
function checkSession(response, path, sentToken) {
  if (response.status !== 401 || !sentToken || path === '/auth/login') return;
  if (getToken() === sentToken) notifySessionExpired();
}

export async function apiGet(path) {
  const token = getToken();
  let response;
  try {
    response = await fetch(`/api${path}`, {
      headers: withAuth({ Accept: 'application/json' }),
    });
  } catch {
    // fetch only rejects on network failures (server down, no connection)
    throw new ApiError('Could not reach the server', 0);
  }

  if (!response.ok) {
    checkSession(response, path, token);
    // The backend sends { error } on failures, but fall back if the body is not JSON
    const body = await response.json().catch(() => ({}));
    throw toApiError(response, body);
  }

  return response.json();
}

// Same as apiGet, but for files (for example a PDF): answers with a Blob instead of JSON
export async function apiGetBlob(path) {
  const token = getToken();
  let response;
  try {
    response = await fetch(`/api${path}`, { headers: withAuth({}) });
  } catch {
    throw new ApiError('Could not reach the server', 0);
  }

  if (!response.ok) {
    checkSession(response, path, token);
    const body = await response.json().catch(() => ({}));
    throw toApiError(response, body);
  }

  return response.blob();
}

export async function apiPost(path, data) {
  return sendJson('POST', path, data);
}

export async function apiPut(path, data) {
  return sendJson('PUT', path, data);
}

export async function apiPatch(path, data) {
  return sendJson('PATCH', path, data);
}

// DELETE has no request body. A 204 answer has no JSON either, so fall back to {}
export async function apiDelete(path) {
  const token = getToken();
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method: 'DELETE',
      headers: withAuth({ Accept: 'application/json' }),
    });
  } catch {
    throw new ApiError('Could not reach the server', 0);
  }

  if (!response.ok) {
    checkSession(response, path, token);
    const body = await response.json().catch(() => ({}));
    throw toApiError(response, body);
  }

  return response.json().catch(() => ({}));
}

async function sendJson(method, path, data) {
  let response;
  const token = getToken();
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: withAuth({
        'Content-Type': 'application/json',
        Accept: 'application/json',
      }),
      body: JSON.stringify(data),
    });
  } catch {
    throw new ApiError('Could not reach the server', 0);
  }

  if (!response.ok) {
    checkSession(response, path, token);
    const body = await response.json().catch(() => ({}));
    throw toApiError(response, body);
  }

  return response.json().catch(() => ({}));
}

// 502/503/504 mean a proxy or gateway could not reach the backend
function toApiError(response, body) {
  if (response.status >= 502 && response.status <= 504) {
    return new ApiError('Could not reach the server', response.status);
  }
  return new ApiError(body.error || 'Request failed', response.status);
}
