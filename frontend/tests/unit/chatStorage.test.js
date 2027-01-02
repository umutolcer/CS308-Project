import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  clearConversationId,
  getGuestId,
  loadConversationId,
  saveConversationId,
} from '../../src/chat/chatStorage';

describe('chatStorage', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  test('creates a guest id in the format the server accepts', () => {
    // Arrange & Act
    const guestId = getGuestId();

    // Assert
    expect(guestId).toMatch(/^[0-9a-f]{32}$/);
  });

  test('returns the same guest id every time', () => {
    // Arrange
    const first = getGuestId();

    // Act
    const second = getGuestId();

    // Assert
    expect(second).toBe(first);
  });

  test('keeps one guest id when localStorage is not available', () => {
    // Arrange
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage disabled');
    });

    // Act
    const ids = [getGuestId(), getGuestId()];

    // Assert
    expect(ids[0]).toMatch(/^[0-9a-f]{32}$/);
    expect(ids[1]).toBe(ids[0]);
  });

  test('keeps the conversation of each owner apart', () => {
    // Arrange & Act
    saveConversationId('guest', 'c1');

    // Assert
    expect(loadConversationId('guest')).toBe('c1');
    expect(loadConversationId('u1')).toBeNull();
  });

  test('forgets a cleared conversation', () => {
    // Arrange
    saveConversationId('guest', 'c1');

    // Act
    clearConversationId('guest');

    // Assert
    expect(loadConversationId('guest')).toBeNull();
  });
});
