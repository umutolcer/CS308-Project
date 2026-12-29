// The models are mocked, so these tests never connect to MongoDB
jest.mock('../../../src/models/Conversation', () => ({
  findOne: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(),
  findOneAndUpdate: jest.fn(),
  exists: jest.fn(),
  create: jest.fn(),
  MAX_GUEST_NAME_LENGTH: 50,
}));
jest.mock('../../../src/models/ChatMessage', () => ({
  find: jest.fn(),
  create: jest.fn(),
  MAX_MESSAGE_LENGTH: 1000,
}));
jest.mock('../../../src/models/User', () => ({ findById: jest.fn() }));

const Conversation = require('../../../src/models/Conversation');
const ChatMessage = require('../../../src/models/ChatMessage');
const User = require('../../../src/models/User');
const chat = require('../../../src/services/chatService');

const CUSTOMER_ID = '665f1c2e8b3a4d0012345678';
const OTHER_CUSTOMER_ID = '665f1c2e8b3a4d0012345679';
const AGENT_ID = '665f1c2e8b3a4d00123456aa';
const CONVERSATION_ID = '674d00000000000000000001';
const GUEST_ID = 'guest-1234567890abcdef';

const customer = { type: 'customer', userId: CUSTOMER_ID };
const guest = { type: 'guest', guestId: GUEST_ID };
const agent = { type: 'agent', userId: AGENT_ID };

// Mimics a Mongoose query: chainable, and awaitable to `result`
function query(result) {
  const q = {
    sort: jest.fn(() => q),
    populate: jest.fn(() => q),
    select: jest.fn(() => q),
    lean: jest.fn(() => q),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
}

const doc = (data) => ({ ...data, toObject: () => data });

beforeEach(() => {
  jest.resetAllMocks();
  ChatMessage.find.mockReturnValue(query([]));
});

describe('startConversation', () => {
  test('queues a new conversation for a customer', async () => {
    // Arrange
    Conversation.findOne.mockReturnValue(query(null));
    Conversation.create.mockResolvedValue(doc({ _id: CONVERSATION_ID, customer: CUSTOMER_ID, status: 'waiting' }));

    // Act
    const result = await chat.startConversation(customer);

    // Assert
    expect(Conversation.create).toHaveBeenCalledWith({ customer: CUSTOMER_ID });
    expect(result).toEqual({
      conversation: { _id: CONVERSATION_ID, customer: CUSTOMER_ID, status: 'waiting' },
      messages: [],
      created: true,
    });
  });

  test('queues a new conversation for a guest with a trimmed name', async () => {
    Conversation.findOne.mockReturnValue(query(null));
    Conversation.create.mockResolvedValue(doc({ _id: CONVERSATION_ID }));

    await chat.startConversation(guest, { guestName: '  Ayşe  ' });

    expect(Conversation.create).toHaveBeenCalledWith({ guestId: GUEST_ID, guestName: 'Ayşe' });
  });

  test('stores no name for a guest who gave a blank or non-text name', async () => {
    Conversation.findOne.mockReturnValue(query(null));
    Conversation.create.mockResolvedValue(doc({ _id: CONVERSATION_ID }));

    await chat.startConversation(guest, { guestName: { $ne: null } });

    expect(Conversation.create).toHaveBeenCalledWith({ guestId: GUEST_ID, guestName: null });
  });

  test('returns the open conversation with its history instead of queueing a second one', async () => {
    const open = { _id: CONVERSATION_ID, customer: CUSTOMER_ID, status: 'active' };
    const messages = [{ text: 'hi' }];
    Conversation.findOne.mockReturnValue(query(open));
    ChatMessage.find.mockReturnValue(query(messages));

    const result = await chat.startConversation(customer);

    expect(Conversation.findOne).toHaveBeenCalledWith({
      customer: CUSTOMER_ID,
      status: { $in: ['waiting', 'active'] },
    });
    expect(Conversation.create).not.toHaveBeenCalled();
    expect(result).toEqual({ conversation: open, messages, created: false });
  });

  test('refuses support agents', async () => {
    await expect(chat.startConversation(agent)).rejects.toMatchObject({ code: 'forbidden' });
    expect(Conversation.create).not.toHaveBeenCalled();
  });
});

describe('listWaiting', () => {
  test('returns waiting conversations oldest first', async () => {
    const q = query([{ _id: CONVERSATION_ID }]);
    Conversation.find.mockReturnValue(q);

    const result = await chat.listWaiting();

    expect(Conversation.find).toHaveBeenCalledWith({ status: 'waiting' });
    expect(q.sort).toHaveBeenCalledWith({ createdAt: 1 });
    expect(result).toEqual([{ _id: CONVERSATION_ID }]);
  });
});

describe('claimConversation', () => {
  test('assigns a waiting conversation to the agent in one atomic update', async () => {
    // Arrange
    const claimed = { _id: CONVERSATION_ID, status: 'active', agent: AGENT_ID };
    Conversation.findOneAndUpdate.mockReturnValue(query(claimed));
    User.findById.mockReturnValue(query({ name: 'Zeynep' }));

    // Act
    const result = await chat.claimConversation(CONVERSATION_ID, AGENT_ID);

    // Assert
    const [filter, update] = Conversation.findOneAndUpdate.mock.calls[0];
    expect(filter).toEqual({ _id: CONVERSATION_ID, status: 'waiting' });
    expect(update.$set).toMatchObject({ status: 'active', agent: AGENT_ID });
    expect(update.$set.claimedAt).toBeInstanceOf(Date);
    expect(result).toEqual({ conversation: claimed, messages: [], agentName: 'Zeynep' });
  });

  test('reports a conflict when another agent claimed it first', async () => {
    Conversation.findOneAndUpdate.mockReturnValue(query(null));
    Conversation.exists.mockResolvedValue({ _id: CONVERSATION_ID });

    await expect(chat.claimConversation(CONVERSATION_ID, AGENT_ID)).rejects.toMatchObject({
      code: 'conflict',
      message: 'Conversation was already claimed',
    });
  });

  test('reports not found for an unknown conversation', async () => {
    Conversation.findOneAndUpdate.mockReturnValue(query(null));
    Conversation.exists.mockResolvedValue(null);

    await expect(chat.claimConversation(CONVERSATION_ID, AGENT_ID)).rejects.toMatchObject({ code: 'not_found' });
  });

  test('rejects an invalid id without querying the database', async () => {
    await expect(chat.claimConversation('abc', AGENT_ID)).rejects.toMatchObject({ code: 'bad_request' });
    expect(Conversation.findOneAndUpdate).not.toHaveBeenCalled();
  });
});

describe('canAccess', () => {
  const conversation = { customer: CUSTOMER_ID, guestId: null, agent: AGENT_ID };

  test.each([
    ['the owning customer', customer, true],
    ['another customer', { type: 'customer', userId: OTHER_CUSTOMER_ID }, false],
    ['the assigned agent', agent, true],
    ['another agent', { type: 'agent', userId: OTHER_CUSTOMER_ID }, false],
    ['a guest', guest, false],
  ])('%s → %s', (_, participant, expected) => {
    expect(chat.canAccess(participant, conversation)).toBe(expected);
  });

  test('lets the owning guest in', () => {
    expect(chat.canAccess(guest, { customer: null, guestId: GUEST_ID, agent: null })).toBe(true);
  });

  test('does not let an agent into an unclaimed conversation', () => {
    expect(chat.canAccess(agent, { customer: CUSTOMER_ID, agent: null })).toBe(false);
  });

  test('returns false for a missing conversation', () => {
    expect(chat.canAccess(customer, null)).toBe(false);
  });
});

describe('openConversation', () => {
  test('returns the conversation and its history to a member', async () => {
    const conversation = { _id: CONVERSATION_ID, customer: CUSTOMER_ID, status: 'active' };
    Conversation.findById.mockReturnValue(query(conversation));
    ChatMessage.find.mockReturnValue(query([{ text: 'hi' }]));

    await expect(chat.openConversation(customer, CONVERSATION_ID)).resolves.toEqual({
      conversation,
      messages: [{ text: 'hi' }],
    });
  });

  test('hides a conversation of someone else as not found', async () => {
    Conversation.findById.mockReturnValue(query({ _id: CONVERSATION_ID, customer: OTHER_CUSTOMER_ID }));

    await expect(chat.openConversation(customer, CONVERSATION_ID)).rejects.toMatchObject({ code: 'not_found' });
  });
});

describe('sendMessage', () => {
  const activeConversation = { _id: CONVERSATION_ID, customer: CUSTOMER_ID, agent: AGENT_ID, status: 'active' };

  test('saves a customer message', async () => {
    Conversation.findById.mockReturnValue(query(activeConversation));
    ChatMessage.create.mockResolvedValue(doc({ _id: 'm1', text: 'hello' }));

    const message = await chat.sendMessage(customer, CONVERSATION_ID, 'hello');

    expect(ChatMessage.create).toHaveBeenCalledWith({
      conversation: CONVERSATION_ID,
      senderType: 'customer',
      sender: CUSTOMER_ID,
      text: 'hello',
    });
    expect(message).toEqual({ _id: 'm1', text: 'hello' });
  });

  test('saves a guest message without a sender id', async () => {
    Conversation.findById.mockReturnValue(query({ _id: CONVERSATION_ID, guestId: GUEST_ID, status: 'waiting' }));
    ChatMessage.create.mockResolvedValue(doc({}));

    await chat.sendMessage(guest, CONVERSATION_ID, 'hello');

    expect(ChatMessage.create).toHaveBeenCalledWith(expect.objectContaining({ senderType: 'guest', sender: null }));
  });

  test('saves an agent message in a claimed conversation', async () => {
    Conversation.findById.mockReturnValue(query(activeConversation));
    ChatMessage.create.mockResolvedValue(doc({}));

    await chat.sendMessage(agent, CONVERSATION_ID, 'How can I help?');

    expect(ChatMessage.create).toHaveBeenCalledWith(expect.objectContaining({ senderType: 'agent', sender: AGENT_ID }));
  });

  test('rejects a message to a conversation of someone else', async () => {
    Conversation.findById.mockReturnValue(query({ ...activeConversation, customer: OTHER_CUSTOMER_ID }));

    await expect(chat.sendMessage(customer, CONVERSATION_ID, 'hi')).rejects.toMatchObject({ code: 'not_found' });
    expect(ChatMessage.create).not.toHaveBeenCalled();
  });

  test('rejects a message to a closed conversation', async () => {
    Conversation.findById.mockReturnValue(query({ ...activeConversation, status: 'closed' }));

    await expect(chat.sendMessage(customer, CONVERSATION_ID, 'hi')).rejects.toMatchObject({ code: 'conflict' });
  });

  test.each([
    ['empty text', ''],
    ['whitespace', '   '],
    ['a non-string', { $gt: '' }],
    ['text over 1000 characters', 'a'.repeat(1001)],
  ])('rejects %s without touching the database', async (_, text) => {
    await expect(chat.sendMessage(customer, CONVERSATION_ID, text)).rejects.toMatchObject({ code: 'bad_request' });
    expect(Conversation.findById).not.toHaveBeenCalled();
  });
});
