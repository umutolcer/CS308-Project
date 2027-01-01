const http = require('http');
const jwt = require('jsonwebtoken');
const { io: connect } = require('socket.io-client');

// The service is mocked, so these tests never connect to MongoDB.
// ChatError stays real so the socket layer can tell it apart from crashes.
jest.mock('../../../src/services/chatService', () => {
  const actual = jest.requireActual('../../../src/services/chatService');
  return {
    ChatError: actual.ChatError,
    startConversation: jest.fn(),
    listWaiting: jest.fn(),
    claimConversation: jest.fn(),
    openConversation: jest.fn(),
    sendMessage: jest.fn(),
  };
});
const chat = require('../../../src/services/chatService');
const { createChatServer, identify } = require('../../../src/socket/chatSocket');

const SECRET = 'test-secret';
const CUSTOMER_ID = '665f1c2e8b3a4d0012345678';
const AGENT_ID = '665f1c2e8b3a4d00123456aa';
const CONVERSATION_ID = '674d00000000000000000001';
const GUEST_ID = 'guest-1234567890abcdef';

const tokenFor = (role, sub) => jwt.sign({ role }, SECRET, { subject: sub });

let httpServer;
let ioServer;
let url;
const clients = [];

function client(auth) {
  const socket = connect(url, { auth, transports: ['websocket'], forceNew: true, reconnection: false });
  clients.push(socket);
  return socket;
}

// Connects and resolves once the server accepted the handshake
function connected(auth) {
  const socket = client(auth);
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

const emit = (socket, event, payload) => socket.timeout(2000).emitWithAck(event, payload);
const nextEvent = (socket, event) => new Promise((resolve) => socket.once(event, resolve));

beforeAll(async () => {
  process.env.JWT_SECRET = SECRET;
  httpServer = http.createServer();
  ioServer = createChatServer(httpServer);
  await new Promise((resolve) => httpServer.listen(0, resolve));
  url = `http://localhost:${httpServer.address().port}`;
});

afterEach(() => {
  while (clients.length) clients.pop().disconnect();
  jest.resetAllMocks();
});

afterAll(async () => {
  ioServer.close();
  await new Promise((resolve) => httpServer.close(resolve));
});

describe('identify (handshake)', () => {
  test('a customer token makes a customer', () => {
    expect(identify({ token: tokenFor('customer', CUSTOMER_ID) })).toEqual({ type: 'customer', userId: CUSTOMER_ID });
  });

  test('a support agent token makes an agent', () => {
    expect(identify({ token: tokenFor('support_agent', AGENT_ID) })).toEqual({ type: 'agent', userId: AGENT_ID });
  });

  test('a guest id makes a guest', () => {
    expect(identify({ guestId: GUEST_ID })).toEqual({ type: 'guest', guestId: GUEST_ID });
  });

  test.each(['sales_manager', 'product_manager'])('refuses %s', (role) => {
    expect(() => identify({ token: tokenFor(role, AGENT_ID) })).toThrow('only available to customers and support agents');
  });

  test('refuses a tampered token even when a guest id is also given', () => {
    expect(() => identify({ token: 'not-a-jwt', guestId: GUEST_ID })).toThrow('Invalid or expired token');
  });

  test.each([undefined, '', 'short', 'has spaces in it!!', 'x'.repeat(65), { $ne: null }])(
    'refuses guest id %p',
    (guestId) => {
      expect(() => identify({ guestId })).toThrow('Authentication required');
    }
  );
});

describe('connection', () => {
  test('rejects a connection without credentials', async () => {
    await expect(connected({})).rejects.toThrow('Authentication required');
  });

  test('accepts a guest', async () => {
    const socket = await connected({ guestId: GUEST_ID });

    expect(socket.connected).toBe(true);
  });
});

describe('chat:start', () => {
  test('a guest starts a conversation and agents see it in the queue', async () => {
    // Arrange
    const conversation = { _id: CONVERSATION_ID, guestId: GUEST_ID, status: 'waiting' };
    chat.startConversation.mockResolvedValue({ conversation, messages: [], created: true });
    const agentSocket = await connected({ token: tokenFor('support_agent', AGENT_ID) });
    const guestSocket = await connected({ guestId: GUEST_ID });
    const queued = nextEvent(agentSocket, 'queue:new');

    // Act
    const ack = await emit(guestSocket, 'chat:start', { guestName: 'Ayşe' });

    // Assert
    expect(ack).toEqual({ ok: true, conversation, messages: [] });
    expect(chat.startConversation).toHaveBeenCalledWith(
      { type: 'guest', guestId: GUEST_ID },
      { guestName: 'Ayşe' }
    );
    await expect(queued).resolves.toEqual({ conversation });
  });

  test('a returning customer gets the open conversation without a new queue entry', async () => {
    const conversation = { _id: CONVERSATION_ID, customer: CUSTOMER_ID, status: 'active' };
    chat.startConversation.mockResolvedValue({ conversation, messages: [{ text: 'hi' }], created: false });
    const agentSocket = await connected({ token: tokenFor('support_agent', AGENT_ID) });
    const queueListener = jest.fn();
    agentSocket.on('queue:new', queueListener);
    const customerSocket = await connected({ token: tokenFor('customer', CUSTOMER_ID) });

    const ack = await emit(customerSocket, 'chat:start');

    expect(ack).toEqual({ ok: true, conversation, messages: [{ text: 'hi' }] });
    await new Promise((r) => setTimeout(r, 50));
    expect(queueListener).not.toHaveBeenCalled();
  });

  test('a service error comes back in the acknowledgement', async () => {
    chat.startConversation.mockRejectedValue(new chat.ChatError('Only customers and guests can start a conversation', 'forbidden'));
    const agentSocket = await connected({ token: tokenFor('support_agent', AGENT_ID) });

    const ack = await emit(agentSocket, 'chat:start');

    expect(ack).toEqual({ ok: false, error: 'Only customers and guests can start a conversation', code: 'forbidden' });
  });

  test('an unexpected error is not leaked to the client', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    chat.startConversation.mockRejectedValue(new Error('Mongo connection string xyz'));
    const guestSocket = await connected({ guestId: GUEST_ID });

    const ack = await emit(guestSocket, 'chat:start');

    expect(ack).toEqual({ ok: false, error: 'Something went wrong', code: 'server_error' });
    console.error.mockRestore();
  });
});

describe('queue:list', () => {
  test('returns the waiting queue to an agent', async () => {
    chat.listWaiting.mockResolvedValue([{ _id: CONVERSATION_ID }]);
    const agentSocket = await connected({ token: tokenFor('support_agent', AGENT_ID) });

    await expect(emit(agentSocket, 'queue:list')).resolves.toEqual({
      ok: true,
      conversations: [{ _id: CONVERSATION_ID }],
    });
  });

  test('is forbidden for customers', async () => {
    const customerSocket = await connected({ token: tokenFor('customer', CUSTOMER_ID) });

    await expect(emit(customerSocket, 'queue:list')).resolves.toMatchObject({ ok: false, code: 'forbidden' });
    expect(chat.listWaiting).not.toHaveBeenCalled();
  });
});

describe('queue:claim', () => {
  test('the agent claims a conversation; the customer and other agents are told', async () => {
    // Arrange
    const conversation = { _id: CONVERSATION_ID, customer: CUSTOMER_ID, status: 'active', agent: AGENT_ID };
    chat.startConversation.mockResolvedValue({ conversation: { _id: CONVERSATION_ID }, messages: [], created: false });
    chat.claimConversation.mockResolvedValue({ conversation, messages: [], agentName: 'Zeynep' });

    const customerSocket = await connected({ token: tokenFor('customer', CUSTOMER_ID) });
    await emit(customerSocket, 'chat:start');
    const agentSocket = await connected({ token: tokenFor('support_agent', AGENT_ID) });
    const otherAgent = await connected({ token: tokenFor('support_agent', '665f1c2e8b3a4d00123456bb') });
    const claimedForCustomer = nextEvent(customerSocket, 'chat:claimed');
    const claimedForAgents = nextEvent(otherAgent, 'queue:claimed');

    // Act
    const ack = await emit(agentSocket, 'queue:claim', { conversationId: CONVERSATION_ID });

    // Assert
    expect(ack).toEqual({ ok: true, conversation, messages: [] });
    expect(chat.claimConversation).toHaveBeenCalledWith(CONVERSATION_ID, AGENT_ID);
    await expect(claimedForCustomer).resolves.toEqual({ conversationId: CONVERSATION_ID, agentName: 'Zeynep' });
    await expect(claimedForAgents).resolves.toEqual({ conversationId: CONVERSATION_ID });
  });

  test('reports a conflict when the conversation was already taken', async () => {
    chat.claimConversation.mockRejectedValue(new chat.ChatError('Conversation was already claimed', 'conflict'));
    const agentSocket = await connected({ token: tokenFor('support_agent', AGENT_ID) });

    await expect(emit(agentSocket, 'queue:claim', { conversationId: CONVERSATION_ID })).resolves.toEqual({
      ok: false,
      error: 'Conversation was already claimed',
      code: 'conflict',
    });
  });

  test('is forbidden for guests', async () => {
    const guestSocket = await connected({ guestId: GUEST_ID });

    await expect(emit(guestSocket, 'queue:claim', { conversationId: CONVERSATION_ID })).resolves.toMatchObject({
      ok: false,
      code: 'forbidden',
    });
    expect(chat.claimConversation).not.toHaveBeenCalled();
  });
});

describe('chat:message', () => {
  test('a message reaches the other side of the conversation', async () => {
    // Arrange: customer and agent are both in the conversation room
    const conversation = { _id: CONVERSATION_ID };
    chat.startConversation.mockResolvedValue({ conversation, messages: [], created: false });
    chat.claimConversation.mockResolvedValue({ conversation, messages: [], agentName: 'Zeynep' });
    const message = { _id: 'm1', conversation: CONVERSATION_ID, senderType: 'customer', text: 'hello' };
    chat.sendMessage.mockResolvedValue(message);

    const customerSocket = await connected({ token: tokenFor('customer', CUSTOMER_ID) });
    await emit(customerSocket, 'chat:start');
    const agentSocket = await connected({ token: tokenFor('support_agent', AGENT_ID) });
    await emit(agentSocket, 'queue:claim', { conversationId: CONVERSATION_ID });
    const received = nextEvent(agentSocket, 'chat:message');

    // Act
    const ack = await emit(customerSocket, 'chat:message', { conversationId: CONVERSATION_ID, text: 'hello' });

    // Assert
    expect(ack).toEqual({ ok: true, message });
    expect(chat.sendMessage).toHaveBeenCalledWith(
      { type: 'customer', userId: CUSTOMER_ID },
      CONVERSATION_ID,
      'hello'
    );
    await expect(received).resolves.toEqual({ message });
  });

  test('a rejected message is reported only to the sender', async () => {
    chat.sendMessage.mockRejectedValue(new chat.ChatError('Conversation not found', 'not_found'));
    const guestSocket = await connected({ guestId: GUEST_ID });

    await expect(
      emit(guestSocket, 'chat:message', { conversationId: CONVERSATION_ID, text: 'hi' })
    ).resolves.toEqual({ ok: false, error: 'Conversation not found', code: 'not_found' });
  });
});

describe('chat:join', () => {
  test('rejoins a conversation after a reconnect', async () => {
    const conversation = { _id: CONVERSATION_ID };
    chat.openConversation.mockResolvedValue({ conversation, messages: [{ text: 'hi' }] });
    const agentSocket = await connected({ token: tokenFor('support_agent', AGENT_ID) });

    const ack = await emit(agentSocket, 'chat:join', { conversationId: CONVERSATION_ID });

    expect(ack).toEqual({ ok: true, conversation, messages: [{ text: 'hi' }] });
    expect(chat.openConversation).toHaveBeenCalledWith({ type: 'agent', userId: AGENT_ID }, CONVERSATION_ID);
  });
});
