const GUEST_ID_KEY = 'cs308_chat_guest_id';
const conversationKey = (owner) => `cs308_chat_${owner}`;

// 32 random hex characters. The server recognises a guest only by this id, so it
// has to be impossible to guess (Math.random would not be good enough).
function createGuestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// Used when localStorage is not available: the guest keeps one id until a reload
let memoryGuestId = null;

// The same browser always gets the same id, so a guest finds the chat after a reload
export function getGuestId() {
  try {
    const saved = localStorage.getItem(GUEST_ID_KEY);
    if (saved) return saved;
    const created = createGuestId();
    localStorage.setItem(GUEST_ID_KEY, created);
    return created;
  } catch {
    memoryGuestId ??= createGuestId();
    return memoryGuestId;
  }
}

// The conversation is saved per owner ("guest" or a user id), so a customer who
// logs in on a shared computer does not continue the chat of someone else
export function loadConversationId(owner) {
  try {
    return localStorage.getItem(conversationKey(owner));
  } catch {
    return null;
  }
}

export function saveConversationId(owner, conversationId) {
  try {
    localStorage.setItem(conversationKey(owner), conversationId);
  } catch {
    // ignore: the chat still works, it just does not reopen after a reload
  }
}

export function clearConversationId(owner) {
  try {
    localStorage.removeItem(conversationKey(owner));
  } catch {
    // ignore
  }
}
