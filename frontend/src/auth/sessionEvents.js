// Lets the API client tell the AuthProvider that the server no longer accepts the
// token, without the client having to know about React.
const listeners = new Set();

export function onSessionExpired(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function notifySessionExpired() {
  listeners.forEach((listener) => listener());
}
