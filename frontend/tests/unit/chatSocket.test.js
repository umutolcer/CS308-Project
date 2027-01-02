import { beforeEach, describe, expect, test, vi } from 'vitest';

const { io } = vi.hoisted(() => ({ io: vi.fn() }));
vi.mock('socket.io-client', () => ({ io }));

import { connectToChat, request } from '../../src/chat/chatSocket';

function socketAnswering(emitWithAck) {
  return { timeout: vi.fn(() => ({ emitWithAck })) };
}

describe('connectToChat', () => {
  beforeEach(() => io.mockReset());

  test('connects a customer with the login token only', () => {
    // Arrange & Act
    connectToChat({ token: 'jwt', guestId: 'guest-id' });

    // Assert
    expect(io.mock.calls[0][0].auth).toEqual({ token: 'jwt' });
  });

  test('connects a guest with the guest id', () => {
    // Arrange & Act
    connectToChat({ token: null, guestId: 'guest-id' });

    // Assert
    expect(io.mock.calls[0][0].auth).toEqual({ guestId: 'guest-id' });
  });
});

describe('request', () => {
  test('returns the answer of the server', async () => {
    // Arrange
    const emitWithAck = vi.fn().mockResolvedValue({ ok: true, messages: [] });

    // Act
    const answer = await request(socketAnswering(emitWithAck), 'chat:join', { conversationId: 'c1' });

    // Assert
    expect(emitWithAck).toHaveBeenCalledWith('chat:join', { conversationId: 'c1' });
    expect(answer.messages).toEqual([]);
  });

  test('throws the error and code of a refused event', async () => {
    // Arrange
    const refused = { ok: false, error: 'Conversation is closed', code: 'conflict' };
    const socket = socketAnswering(vi.fn().mockResolvedValue(refused));

    // Act & Assert
    await expect(request(socket, 'chat:message', {})).rejects.toMatchObject({
      message: 'Conversation is closed',
      code: 'conflict',
    });
  });

  test('throws "unreachable" when the server does not answer in time', async () => {
    // Arrange
    const socket = socketAnswering(vi.fn().mockRejectedValue(new Error('operation has timed out')));

    // Act & Assert
    await expect(request(socket, 'chat:start', {})).rejects.toMatchObject({ code: 'unreachable' });
  });
});
