import { io } from 'socket.io-client';

const ANSWER_TIMEOUT_MS = 10000;

export class ChatError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'ChatError';
    this.code = code;
  }
}

// Opens a new connection to the chat server. Customers are recognised by their
// login token and guests by the random id of their browser.
export function connectToChat({ token, guestId }) {
  return io({ auth: token ? { token } : { guestId }, forceNew: true });
}

// Sends an event and waits for the answer of the server, which is either
// { ok: true, ...data } or { ok: false, error, code }
export async function request(socket, event, data) {
  let answer;
  try {
    answer = await socket.timeout(ANSWER_TIMEOUT_MS).emitWithAck(event, data);
  } catch {
    // No answer in time, or the connection dropped while waiting
    throw new ChatError('Could not reach the support chat', 'unreachable');
  }
  if (!answer.ok) throw new ChatError(answer.error || 'Something went wrong', answer.code);
  return answer;
}
