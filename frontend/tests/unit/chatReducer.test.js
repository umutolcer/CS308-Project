import { describe, expect, test } from 'vitest';

import { chatReducer, initialChat, mergeMessages } from '../../src/chat/chatReducer';

function message(id, minute, senderType = 'agent') {
  return {
    _id: id,
    conversation: 'c1',
    senderType,
    text: `text ${id}`,
    createdAt: `2027-01-02T10:0${minute}:00.000Z`,
  };
}

const conversation = { _id: 'c1', status: 'waiting' };
const openChat = { ...initialChat, phase: 'ready', conversation };

describe('mergeMessages', () => {
  test('adds a message that arrives twice only once', () => {
    // Arrange & Act
    const merged = mergeMessages([message('m1', 1)], [message('m1', 1), message('m2', 2)]);

    // Assert
    expect(merged.map((item) => item._id)).toEqual(['m1', 'm2']);
  });

  test('sorts messages by the time they were sent', () => {
    // Arrange & Act
    const merged = mergeMessages([message('m3', 3)], [message('m1', 1)]);

    // Assert
    expect(merged.map((item) => item._id)).toEqual(['m1', 'm3']);
  });
});

describe('chatReducer', () => {
  test('does not count the history of a reopened chat as unread', () => {
    // Arrange & Act
    const state = chatReducer(initialChat, { type: 'opened', conversation, messages: [message('m1', 1)] });

    // Assert
    expect(state.phase).toBe('ready');
    expect(state.unread).toBe(0);
  });

  test('counts agent messages that were missed during a reconnect', () => {
    // Arrange
    const before = { ...openChat, phase: 'connecting', messages: [message('m1', 1)] };

    // Act
    const state = chatReducer(before, {
      type: 'opened',
      conversation,
      messages: [message('m1', 1), message('m2', 2)],
    });

    // Assert
    expect(state.unread).toBe(1);
  });

  test('counts a new agent message as unread', () => {
    // Arrange & Act
    const state = chatReducer(openChat, { type: 'message', message: message('m1', 1) });

    // Assert
    expect(state.unread).toBe(1);
  });

  test('does not count own messages as unread', () => {
    // Arrange & Act
    const state = chatReducer(openChat, { type: 'message', message: message('m1', 1, 'guest') });

    // Assert
    expect(state.messages).toHaveLength(1);
    expect(state.unread).toBe(0);
  });

  test('ignores a message of another conversation', () => {
    // Arrange
    const other = { ...message('m1', 1), conversation: 'c2' };

    // Act
    const state = chatReducer(openChat, { type: 'message', message: other });

    // Assert
    expect(state).toBe(openChat);
  });

  test('remembers the agent who took the chat', () => {
    // Arrange & Act
    const state = chatReducer(openChat, { type: 'claimed', conversationId: 'c1', agentName: 'Selin' });

    // Assert
    expect(state.agentName).toBe('Selin');
    expect(state.conversation.status).toBe('active');
  });
});
