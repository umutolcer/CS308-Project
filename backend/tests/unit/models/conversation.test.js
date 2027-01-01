const mongoose = require('mongoose');
const Conversation = require('../../../src/models/Conversation');

// These tests use Mongoose validation only and never connect to MongoDB.
const customerData = () => ({ customer: new mongoose.Types.ObjectId() });
const guestData = () => ({ guestId: 'guest-1234567890abcdef', guestName: 'Ayşe' });

describe('Conversation model validation', () => {
  test('accepts a customer conversation', async () => {
    await expect(new Conversation(customerData()).validate()).resolves.toBeUndefined();
  });

  test('accepts a guest conversation', async () => {
    await expect(new Conversation(guestData()).validate()).resolves.toBeUndefined();
  });

  test('starts in the waiting queue without an agent', () => {
    const conversation = new Conversation(customerData());

    expect(conversation.status).toBe('waiting');
    expect(conversation.agent).toBeNull();
    expect(conversation.claimedAt).toBeNull();
  });

  test.each(['waiting', 'active', 'closed'])('accepts the %s status', async (status) => {
    const conversation = new Conversation({ ...customerData(), status });

    await expect(conversation.validate()).resolves.toBeUndefined();
  });

  test('rejects an unknown status', async () => {
    const conversation = new Conversation({ ...customerData(), status: 'paused' });

    await expect(conversation.validate()).rejects.toThrow('Status must be one of');
  });

  test('rejects a conversation without an owner', async () => {
    await expect(new Conversation({}).validate()).rejects.toThrow('either a customer or a guest');
  });

  test('rejects a conversation with both a customer and a guest', async () => {
    const conversation = new Conversation({ ...customerData(), ...guestData() });

    await expect(conversation.validate()).rejects.toThrow('either a customer or a guest');
  });

  test('rejects a guest name longer than 50 characters', async () => {
    const conversation = new Conversation({ ...guestData(), guestName: 'a'.repeat(51) });

    await expect(conversation.validate()).rejects.toThrow('Guest name must be at most 50 characters');
  });
});
