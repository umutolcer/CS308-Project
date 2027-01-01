const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const chatService = require('../services/chatService');

const AGENTS_ROOM = 'support_agents';
// Browser-generated guest id (e.g. crypto.randomUUID()); long enough not to be guessed
const GUEST_ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

const conversationRoom = (id) => `conversation:${id}`;

/*
 * Works out who is connecting from the handshake `auth` payload:
 *   { token }    a logged-in customer or support agent (same JWT as the REST API)
 *   { guestId }  a guest without an account
 * Other staff roles cannot use the chat. Throws with a message for the client.
 */
function identify(auth = {}) {
  if (auth.token) {
    let payload;
    try {
      payload = jwt.verify(auth.token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch {
      throw new Error('Invalid or expired token');
    }
    if (payload.role === 'customer') return { type: 'customer', userId: payload.sub };
    if (payload.role === 'support_agent') return { type: 'agent', userId: payload.sub };
    throw new Error('Chat is only available to customers and support agents');
  }

  if (typeof auth.guestId === 'string' && GUEST_ID_PATTERN.test(auth.guestId)) {
    return { type: 'guest', guestId: auth.guestId };
  }
  throw new Error('Authentication required');
}

// Every event answers through an acknowledgement callback:
// { ok: true, ...data } or { ok: false, error, code }
function handle(fn) {
  return async (...args) => {
    const ack = typeof args[args.length - 1] === 'function' ? args.pop() : () => {};
    try {
      ack({ ok: true, ...(await fn(...args)) });
    } catch (err) {
      if (err instanceof chatService.ChatError) {
        ack({ ok: false, error: err.message, code: err.code });
      } else {
        console.error('Chat error:', err);
        ack({ ok: false, error: 'Something went wrong', code: 'server_error' });
      }
    }
  };
}

function requireAgent(participant) {
  if (participant.type !== 'agent') {
    throw new chatService.ChatError('Only support agents can do this', 'forbidden');
  }
}

function registerHandlers(io, socket) {
  const participant = socket.data.participant;

  if (participant.type === 'agent') socket.join(AGENTS_ROOM);

  // Customer or guest opens the chat. Returns the open conversation or queues a new one.
  socket.on('chat:start', handle(async (payload = {}) => {
    const { conversation, messages, created } = await chatService.startConversation(participant, {
      guestName: payload && payload.guestName,
    });
    socket.join(conversationRoom(conversation._id));
    if (created) io.to(AGENTS_ROOM).emit('queue:new', { conversation });
    return { conversation, messages };
  }));

  // Agent loads the waiting queue
  socket.on('queue:list', handle(async () => {
    requireAgent(participant);
    return { conversations: await chatService.listWaiting() };
  }));

  // Agent takes a conversation from the queue
  socket.on('queue:claim', handle(async (payload = {}) => {
    requireAgent(participant);
    const { conversation, messages, agentName } = await chatService.claimConversation(
      payload && payload.conversationId,
      participant.userId
    );
    const room = conversationRoom(conversation._id);
    socket.join(room);
    // Other agents remove it from their queue; the customer sees who joined
    socket.to(AGENTS_ROOM).emit('queue:claimed', { conversationId: conversation._id });
    socket.to(room).emit('chat:claimed', { conversationId: conversation._id, agentName });
    return { conversation, messages };
  }));

  // Rejoin a conversation after a reconnect (agent, or customer in a new tab)
  socket.on('chat:join', handle(async (payload = {}) => {
    const { conversation, messages } = await chatService.openConversation(
      participant,
      payload && payload.conversationId
    );
    socket.join(conversationRoom(conversation._id));
    return { conversation, messages };
  }));

  socket.on('chat:message', handle(async (payload = {}) => {
    const message = await chatService.sendMessage(
      participant,
      payload && payload.conversationId,
      payload && payload.text
    );
    socket.to(conversationRoom(message.conversation)).emit('chat:message', { message });
    return { message };
  }));
}

/*
 * Attaches the chat server to the HTTP server that also serves the REST API.
 * Returns the Socket.IO instance (tests close it with io.close()).
 */
function createChatServer(httpServer, { corsOrigin = '*' } = {}) {
  const io = new Server(httpServer, { cors: { origin: corsOrigin } });

  io.use((socket, next) => {
    try {
      socket.data.participant = identify(socket.handshake.auth);
      next();
    } catch (err) {
      next(new Error(err.message));
    }
  });

  io.on('connection', (socket) => registerHandlers(io, socket));
  return io;
}

module.exports = { createChatServer, identify, AGENTS_ROOM, conversationRoom };
