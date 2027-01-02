import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const { connectToChat, request } = vi.hoisted(() => ({ connectToChat: vi.fn(), request: vi.fn() }));
vi.mock('../../src/chat/chatSocket', () => ({ connectToChat, request }));

import { AuthContext } from '../../src/auth/authContext';
import { onSessionExpired } from '../../src/auth/sessionEvents';
import Layout from '../../src/components/Layout';

const conversation = { _id: 'c1', status: 'waiting' };
const agentMessage = {
  _id: 'm1',
  conversation: 'c1',
  senderType: 'agent',
  text: 'How can I help?',
  createdAt: '2027-01-02T10:00:00.000Z',
};

// Stands in for the socket.io connection; the tests fire its events by hand
function createFakeSocket() {
  const handlers = {};
  return {
    connected: true,
    active: true,
    on: (event, handler) => {
      handlers[event] = handler;
    },
    disconnect: vi.fn(),
    fire: (event, data) => act(async () => handlers[event](data)),
  };
}

function failure(message, code) {
  return Object.assign(new Error(message), { code });
}

function renderLayout(user = null) {
  const tree = (currentUser) => (
    <AuthContext.Provider value={{ user: currentUser, loading: false, logout: () => {} }}>
      <MemoryRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Link to="/other">Go to other page</Link>} />
            <Route path="other" element={<p>Other page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
  const view = render(tree(user));
  return { rerenderAs: (nextUser) => view.rerender(tree(nextUser)) };
}

async function startChat(visitor) {
  await visitor.click(screen.getByRole('button', { name: 'Support chat' }));
  await visitor.click(screen.getByRole('button', { name: 'Start chat' }));
  await socket.fire('connect');
}

let socket;

describe('ChatWidget', () => {
  beforeEach(() => {
    localStorage.clear();
    socket = createFakeSocket();
    connectToChat.mockReset().mockReturnValue(socket);
    request.mockReset().mockResolvedValue({ ok: true, conversation, messages: [] });
  });

  test('does not connect before the visitor starts a chat', async () => {
    // Arrange
    renderLayout();

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Support chat' }));

    // Assert
    expect(screen.getByRole('dialog', { name: 'Support chat' })).toBeInTheDocument();
    expect(connectToChat).not.toHaveBeenCalled();
  });

  test('starts a guest chat with the name of the guest', async () => {
    // Arrange
    const visitor = userEvent.setup();
    renderLayout();
    await visitor.click(screen.getByRole('button', { name: 'Support chat' }));
    await visitor.type(screen.getByLabelText('Your name (optional)'), ' Ali ');

    // Act
    await visitor.click(screen.getByRole('button', { name: 'Start chat' }));
    await socket.fire('connect');

    // Assert
    expect(connectToChat).toHaveBeenCalledWith({ token: null, guestId: expect.any(String) });
    expect(request).toHaveBeenCalledWith(socket, 'chat:start', { guestName: 'Ali' });
    expect(screen.getByRole('status')).toHaveTextContent('Waiting for a support agent');
  });

  test('connects a customer with the login token and asks for no name', async () => {
    // Arrange
    localStorage.setItem('cs308_token', 'jwt');
    renderLayout({ _id: 'u1', name: 'Ayşe', role: 'customer' });

    // Act
    await startChat(userEvent.setup());

    // Assert
    expect(connectToChat).toHaveBeenCalledWith({ token: 'jwt', guestId: null });
    expect(screen.queryByLabelText('Your name (optional)')).not.toBeInTheDocument();
  });

  test.each(['sales_manager', 'product_manager', 'support_agent'])('shows no chat button to a %s', (role) => {
    // Arrange & Act
    renderLayout({ _id: 'u2', name: 'Staff', role });

    // Assert
    expect(screen.queryByRole('button', { name: 'Support chat' })).not.toBeInTheDocument();
  });

  test('sends a message and clears the input', async () => {
    // Arrange
    const visitor = userEvent.setup();
    renderLayout();
    await startChat(visitor);
    const sent = { ...agentMessage, _id: 'm2', senderType: 'guest', text: 'Hello' };
    request.mockResolvedValue({ ok: true, message: sent });

    // Act
    await visitor.type(screen.getByLabelText('Your message'), 'Hello{Enter}');

    // Assert
    expect(request).toHaveBeenLastCalledWith(socket, 'chat:message', { conversationId: 'c1', text: 'Hello' });
    expect(await screen.findByText('Hello')).toBeInTheDocument();
    expect(screen.getByLabelText('Your message')).toHaveValue('');
  });

  test('keeps the text when a message could not be sent', async () => {
    // Arrange
    const visitor = userEvent.setup();
    renderLayout();
    await startChat(visitor);
    request.mockRejectedValue(failure('Could not reach the support chat', 'unreachable'));

    // Act
    await visitor.type(screen.getByLabelText('Your message'), 'Hello{Enter}');

    // Assert
    expect(await screen.findByRole('alert')).toHaveTextContent('Your message was not sent');
    expect(screen.getByLabelText('Your message')).toHaveValue('Hello');
  });

  test('shows the agent and the message in real time', async () => {
    // Arrange
    renderLayout();
    await startChat(userEvent.setup());

    // Act
    await socket.fire('chat:claimed', { conversationId: 'c1', agentName: 'Selin' });
    await socket.fire('chat:message', { message: agentMessage });

    // Assert
    expect(screen.getByRole('status')).toHaveTextContent('You are chatting with Selin.');
    expect(screen.getByText('How can I help?')).toBeInTheDocument();
  });

  test('shows HTML in a message as plain text', async () => {
    // Arrange
    renderLayout();
    await startChat(userEvent.setup());

    // Act
    await socket.fire('chat:message', { message: { ...agentMessage, text: '<img src=x alt="bad">' } });

    // Assert
    expect(screen.getByText('<img src=x alt="bad">')).toBeInTheDocument();
    expect(screen.queryByAltText('bad')).not.toBeInTheDocument();
  });

  test('stays open and connected when the page changes', async () => {
    // Arrange
    const visitor = userEvent.setup();
    renderLayout();
    await startChat(visitor);
    await socket.fire('chat:message', { message: agentMessage });

    // Act
    await visitor.click(screen.getByRole('link', { name: 'Go to other page' }));

    // Assert
    expect(screen.getByText('Other page')).toBeInTheDocument();
    expect(screen.getByText('How can I help?')).toBeInTheDocument();
    expect(connectToChat).toHaveBeenCalledTimes(1);
    expect(socket.disconnect).not.toHaveBeenCalled();
  });

  test('counts new messages while the window is closed', async () => {
    // Arrange
    const visitor = userEvent.setup();
    renderLayout();
    await startChat(visitor);
    await visitor.click(screen.getByRole('button', { name: 'Close chat' }));

    // Act
    await socket.fire('chat:message', { message: agentMessage });
    const button = screen.getByRole('button', { name: 'Support chat, 1 new' });
    await visitor.click(button);

    // Assert
    expect(button).toHaveAccessibleName('Support chat');
  });

  test('joins the saved chat after a reload instead of starting a new one', async () => {
    // Arrange
    localStorage.setItem('cs308_chat_guest', 'c1');
    renderLayout();

    // Act
    await socket.fire('connect');

    // Assert
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(socket, 'chat:join', { conversationId: 'c1' });
  });

  test('joins the chat again after the connection comes back', async () => {
    // Arrange
    renderLayout();
    await startChat(userEvent.setup());
    await socket.fire('disconnect');
    expect(screen.getByRole('status')).toHaveTextContent('Connecting…');

    // Act
    await socket.fire('connect');

    // Assert
    expect(request).toHaveBeenLastCalledWith(socket, 'chat:join', { conversationId: 'c1' });
    expect(screen.getByRole('status')).toHaveTextContent('Waiting for a support agent');
  });

  test('shows the start form when the saved chat does not exist any more', async () => {
    // Arrange
    localStorage.setItem('cs308_chat_guest', 'old');
    request.mockRejectedValue(failure('Conversation not found', 'not_found'));
    renderLayout();

    // Act
    await socket.fire('connect');
    await userEvent.click(screen.getByRole('button', { name: 'Support chat' }));

    // Assert
    expect(screen.getByRole('button', { name: 'Start chat' })).toBeInTheDocument();
    expect(localStorage.getItem('cs308_chat_guest')).toBeNull();
  });

  test('offers a new chat when the conversation has ended', async () => {
    // Arrange
    const visitor = userEvent.setup();
    renderLayout();
    await startChat(visitor);
    request.mockRejectedValue(failure('Conversation is closed', 'conflict'));

    // Act
    await visitor.type(screen.getByLabelText('Your message'), 'Hello{Enter}');
    request.mockResolvedValue({ ok: true, conversation: { _id: 'c2', status: 'waiting' }, messages: [] });
    await visitor.click(await screen.findByRole('button', { name: 'Start a new chat' }));
    await socket.fire('connect');

    // Assert
    expect(request).toHaveBeenLastCalledWith(socket, 'chat:start', { guestName: '' });
  });

  test('lets the visitor try again when the server refuses the connection', async () => {
    // Arrange
    const visitor = userEvent.setup();
    renderLayout();
    await visitor.click(screen.getByRole('button', { name: 'Support chat' }));
    await visitor.click(screen.getByRole('button', { name: 'Start chat' }));
    socket.active = false;
    await socket.fire('connect_error', new Error('Authentication required'));

    // Act
    await visitor.click(screen.getByRole('button', { name: 'Try again' }));

    // Assert
    expect(connectToChat).toHaveBeenCalledTimes(2);
  });

  test('ends the session when the server rejects the login token', async () => {
    // Arrange
    localStorage.setItem('cs308_token', 'old-jwt');
    localStorage.setItem('cs308_chat_u1', 'c1');
    const expired = vi.fn();
    const stopListening = onSessionExpired(expired);
    renderLayout({ _id: 'u1', name: 'Ayşe', role: 'customer' });
    socket.active = false;

    // Act
    await socket.fire('connect_error', new Error('Invalid or expired token'));
    stopListening();

    // Assert
    expect(expired).toHaveBeenCalledTimes(1);
  });

  test('closes the customer chat after logging out', async () => {
    // Arrange
    localStorage.setItem('cs308_token', 'jwt');
    const { rerenderAs } = renderLayout({ _id: 'u1', name: 'Ayşe', role: 'customer' });
    await startChat(userEvent.setup());
    await socket.fire('chat:message', { message: agentMessage });

    // Act
    rerenderAs(null);

    // Assert
    expect(socket.disconnect).toHaveBeenCalled();
    expect(screen.queryByText('How can I help?')).not.toBeInTheDocument();
  });
});
