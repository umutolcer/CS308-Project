import { useCallback, useEffect, useReducer, useRef, useState } from 'react';

import { notifySessionExpired } from '../auth/sessionEvents';
import { getToken } from '../auth/tokenStorage';
import { chatReducer, initialChat } from './chatReducer';
import { connectToChat, request } from './chatSocket';
import {
  clearConversationId,
  getGuestId,
  loadConversationId,
  saveConversationId,
} from './chatStorage';

export const GUEST_OWNER = 'guest';

// Connects to the support chat and keeps the conversation of one owner: a user id,
// or "guest". Nothing is opened until the visitor starts a chat or already has one.
export function useSupportChat(owner) {
  const [chat, dispatch] = useReducer(chatReducer, initialChat);
  // Increasing this number opens a new connection; 0 means "not connected"
  const [attempt, setAttempt] = useState(() => (loadConversationId(owner) ? 1 : 0));
  const socketRef = useRef(null);
  const guestNameRef = useRef('');

  useEffect(() => {
    if (attempt === 0) return undefined;

    // Answers that arrive after this connection was closed are ignored
    let active = true;
    const update = (action) => {
      if (active) dispatch(action);
    };

    const token = owner === GUEST_OWNER ? null : getToken();
    const socket = connectToChat({ token, guestId: token ? null : getGuestId() });
    socketRef.current = socket;
    update({ type: 'connecting' });

    async function openConversation() {
      const savedId = loadConversationId(owner);
      try {
        // chat:join only reads, while chat:start can put a new chat in the agents' queue
        const { conversation, messages } = savedId
          ? await request(socket, 'chat:join', { conversationId: savedId })
          : await request(socket, 'chat:start', { guestName: guestNameRef.current });
        if (!active) return;
        saveConversationId(owner, conversation._id);
        update({ type: 'opened', conversation, messages });
      } catch (err) {
        if (!active) return;
        if (savedId && (err.code === 'not_found' || err.code === 'bad_request')) {
          // The saved chat does not exist any more, so show the start form again
          clearConversationId(owner);
          update({ type: 'reset' });
          setAttempt(0);
          return;
        }
        // While the connection is down, the next "connect" tries again by itself
        if (socket.connected) update({ type: 'failed', error: err.message });
      }
    }

    // "connect" also fires after every reconnect. The server has forgotten this
    // browser by then, so the conversation has to be joined again.
    socket.on('connect', openConversation);
    socket.on('disconnect', () => update({ type: 'connecting' }));
    socket.on('connect_error', (err) => {
      // Still active: the server is unreachable and socket.io keeps trying
      if (socket.active) return;
      // Not active: the server refused this visitor, so trying again does not help
      update({ type: 'failed', error: err.message });
      if (token && err.message === 'Invalid or expired token' && getToken() === token) {
        notifySessionExpired();
      }
    });
    socket.on('chat:claimed', ({ conversationId, agentName }) => {
      update({ type: 'claimed', conversationId, agentName });
    });
    socket.on('chat:message', ({ message }) => update({ type: 'message', message }));

    return () => {
      active = false;
      socketRef.current = null;
      socket.disconnect();
    };
  }, [attempt, owner]);

  const start = useCallback((guestName = '') => {
    guestNameRef.current = guestName;
    setAttempt((current) => current + 1);
  }, []);

  const startAgain = useCallback(() => {
    clearConversationId(owner);
    dispatch({ type: 'reset' });
    setAttempt((current) => current + 1);
  }, [owner]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);

  const markRead = useCallback(() => dispatch({ type: 'read' }), []);

  const conversationId = chat.conversation?._id;
  // Throws when the message was not sent, so the window can keep the text
  const send = useCallback(async (text) => {
    try {
      const { message } = await request(socketRef.current, 'chat:message', { conversationId, text });
      dispatch({ type: 'message', message });
    } catch (err) {
      if (err.code === 'conflict') dispatch({ type: 'ended' });
      throw err;
    }
  }, [conversationId]);

  return { chat, start, startAgain, retry, markRead, send };
}
