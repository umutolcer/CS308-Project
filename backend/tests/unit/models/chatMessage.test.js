const mongoose = require('mongoose');
const ChatMessage = require('../../../src/models/ChatMessage');

// These tests use Mongoose validation only and never connect to MongoDB.
const validData = () => ({
  conversation: new mongoose.Types.ObjectId(),
  senderType: 'customer',
  sender: new mongoose.Types.ObjectId(),
  text: 'My order has not arrived yet.',
});

describe('ChatMessage model validation', () => {
  test('accepts a complete message', async () => {
    await expect(new ChatMessage(validData()).validate()).resolves.toBeUndefined();
  });

  test('accepts a guest message without a sender', async () => {
    const message = new ChatMessage({ ...validData(), senderType: 'guest', sender: undefined });

    await expect(message.validate()).resolves.toBeUndefined();
    expect(message.sender).toBeNull();
  });

  test.each(['customer', 'guest', 'agent'])('accepts the %s sender type', async (senderType) => {
    await expect(new ChatMessage({ ...validData(), senderType }).validate()).resolves.toBeUndefined();
  });

  test('rejects an unknown sender type', async () => {
    const message = new ChatMessage({ ...validData(), senderType: 'bot' });

    await expect(message.validate()).rejects.toThrow('Sender type must be one of');
  });

  test('trims the text', () => {
    expect(new ChatMessage({ ...validData(), text: '  hello  ' }).text).toBe('hello');
  });

  test('rejects text that is only whitespace', async () => {
    const message = new ChatMessage({ ...validData(), text: '   ' });

    await expect(message.validate()).rejects.toThrow('Message text is required');
  });

  test('accepts text of exactly 1000 characters', async () => {
    const message = new ChatMessage({ ...validData(), text: 'a'.repeat(1000) });

    await expect(message.validate()).resolves.toBeUndefined();
  });

  test('rejects text longer than 1000 characters', async () => {
    const message = new ChatMessage({ ...validData(), text: 'a'.repeat(1001) });

    await expect(message.validate()).rejects.toThrow('Message must be at most 1000 characters');
  });

  test.each(['conversation', 'senderType', 'text'])('requires %s', async (field) => {
    const data = validData();
    delete data[field];

    await expect(new ChatMessage(data).validate()).rejects.toThrow(/is required/);
  });
});
