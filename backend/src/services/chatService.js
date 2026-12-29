const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const ChatMessage = require('../models/ChatMessage');
const User = require('../models/User');
const { MAX_GUEST_NAME_LENGTH } = require('../models/Conversation');
const { MAX_MESSAGE_LENGTH } = require('../models/ChatMessage');

const OPEN_STATUSES = ['waiting', 'active'];

class ChatError extends Error {
  constructor(message, code = 'bad_request') {
    super(message);
    this.name = 'ChatError';
    this.code = code;
  }
}

/*
 * A participant is who is on the other end of the socket:
 *   { type: 'customer', userId }
 *   { type: 'guest', guestId }
 *   { type: 'agent', userId }
 */

// Filter that matches the conversations owned by a customer or a guest
function ownerFilter(participant) {
  if (participant.type === 'customer') return { customer: participant.userId };
  if (participant.type === 'guest') return { guestId: participant.guestId };
  throw new ChatError('Only customers and guests can start a conversation', 'forbidden');
}

function cleanGuestName(name) {
  if (typeof name !== 'string') return null;
  const trimmed = name.trim();
  return trimmed ? trimmed.slice(0, MAX_GUEST_NAME_LENGTH) : null;
}

/*
 * Returns the open conversation of the customer or guest, or starts a new one
 * in the waiting queue. Calling it twice (a refresh, a second tab) does not
 * create a second conversation. `created` tells whether the queue changed.
 */
async function startConversation(participant, { guestName } = {}) {
  const owner = ownerFilter(participant);

  const existing = await Conversation.findOne({ ...owner, status: { $in: OPEN_STATUSES } })
    .sort({ createdAt: -1 })
    .lean();
  if (existing) {
    return { conversation: existing, messages: await getMessages(existing._id), created: false };
  }

  const data = { ...owner };
  if (participant.type === 'guest') data.guestName = cleanGuestName(guestName);

  const created = await Conversation.create(data);
  return { conversation: created.toObject(), messages: [], created: true };
}

// Waiting conversations, oldest first, so agents serve customers in order
async function listWaiting() {
  return Conversation.find({ status: 'waiting' })
    .sort({ createdAt: 1 })
    .populate('customer', 'name email')
    .lean();
}

/*
 * Assigns a waiting conversation to the agent. The status check and the change
 * are one atomic update, so when two agents click "claim" at the same moment
 * only one of them gets the conversation.
 */
async function claimConversation(conversationId, agentId) {
  if (!mongoose.isValidObjectId(conversationId)) {
    throw new ChatError('Invalid conversation id');
  }

  const claimed = await Conversation.findOneAndUpdate(
    { _id: conversationId, status: 'waiting' },
    { $set: { status: 'active', agent: agentId, claimedAt: new Date() } },
    { new: true }
  )
    .populate('customer', 'name email')
    .lean();

  if (!claimed) {
    const exists = await Conversation.exists({ _id: conversationId });
    if (!exists) throw new ChatError('Conversation not found', 'not_found');
    throw new ChatError('Conversation was already claimed', 'conflict');
  }

  const agent = await User.findById(agentId).select('name').lean();
  return {
    conversation: claimed,
    messages: await getMessages(claimed._id),
    agentName: agent ? agent.name : null,
  };
}

// Whether the participant may read and write in this conversation
function canAccess(participant, conversation) {
  if (!conversation) return false;
  if (participant.type === 'customer') {
    return Boolean(conversation.customer) && String(conversation.customer) === String(participant.userId);
  }
  if (participant.type === 'guest') {
    return Boolean(conversation.guestId) && conversation.guestId === participant.guestId;
  }
  if (participant.type === 'agent') {
    return Boolean(conversation.agent) && String(conversation.agent) === String(participant.userId);
  }
  return false;
}

// Loads a conversation the participant belongs to, with its history
async function openConversation(participant, conversationId) {
  if (!mongoose.isValidObjectId(conversationId)) {
    throw new ChatError('Invalid conversation id');
  }
  const conversation = await Conversation.findById(conversationId).lean();
  // Same answer for "does not exist" and "not yours"
  if (!canAccess(participant, conversation)) {
    throw new ChatError('Conversation not found', 'not_found');
  }
  return { conversation, messages: await getMessages(conversation._id) };
}

async function sendMessage(participant, conversationId, text) {
  if (!mongoose.isValidObjectId(conversationId)) {
    throw new ChatError('Invalid conversation id');
  }
  if (typeof text !== 'string' || !text.trim()) {
    throw new ChatError('Message text is required');
  }
  if (text.trim().length > MAX_MESSAGE_LENGTH) {
    throw new ChatError(`Message must be at most ${MAX_MESSAGE_LENGTH} characters`);
  }

  const conversation = await Conversation.findById(conversationId).lean();
  // Same answer for "does not exist" and "not yours"
  if (!canAccess(participant, conversation)) {
    throw new ChatError('Conversation not found', 'not_found');
  }
  if (conversation.status === 'closed') {
    throw new ChatError('Conversation is closed', 'conflict');
  }

  const message = await ChatMessage.create({
    conversation: conversation._id,
    senderType: participant.type,
    sender: participant.type === 'guest' ? null : participant.userId,
    text,
  });
  return message.toObject();
}

async function getMessages(conversationId) {
  return ChatMessage.find({ conversation: conversationId }).sort({ createdAt: 1 }).lean();
}

module.exports = {
  ChatError,
  startConversation,
  listWaiting,
  claimConversation,
  canAccess,
  openConversation,
  sendMessage,
  getMessages,
};
