import { useEffect, useRef, useState } from 'react';

import { useAuth } from '../auth/authContext';
import { GUEST_OWNER, useSupportChat } from '../chat/useSupportChat';
import { canShop } from '../utils/roles';

const MAX_MESSAGE_LENGTH = 1000;
const MAX_GUEST_NAME_LENGTH = 50;

// The chat button in the corner of every page. It lives in Layout, which stays on
// the screen while the pages change, so the chat stays open too.
export default function ChatWidget() {
  const { user, loading } = useAuth();

  // Staff do not ask for support here; agents answer from their own page
  if (loading || !canShop(user)) return null;

  const owner = user?._id ?? GUEST_OWNER;
  // The key gives every user a fresh chat after logging in or out
  return <SupportChat key={owner} owner={owner} />;
}

function SupportChat({ owner }) {
  const [open, setOpen] = useState(false);
  const { chat, start, startAgain, retry, markRead, send } = useSupportChat(owner);
  const toggleRef = useRef(null);

  // Messages that arrive while the window is open are read right away
  useEffect(() => {
    if (open && chat.unread > 0) markRead();
  }, [open, chat.unread, markRead]);

  const close = () => {
    setOpen(false);
    toggleRef.current?.focus();
  };

  const unreadLabel = chat.unread > 0 ? `, ${chat.unread} new` : '';

  return (
    <div className="chat-widget">
      {open && (
        <section
          className="chat-window"
          role="dialog"
          aria-label="Support chat"
          onKeyDown={(event) => {
            if (event.key === 'Escape') close();
          }}
        >
          <header className="chat-header">
            <h2>Support chat</h2>
            <button type="button" className="chat-close" aria-label="Close chat" onClick={close}>
              ×
            </button>
          </header>
          {chat.phase === 'idle' ? (
            <StartForm isGuest={owner === GUEST_OWNER} onStart={start} />
          ) : (
            <Conversation chat={chat} onSend={send} onRetry={retry} onStartAgain={startAgain} />
          )}
        </section>
      )}
      <button
        ref={toggleRef}
        type="button"
        className="button chat-toggle"
        aria-expanded={open}
        aria-label={`Support chat${unreadLabel}`}
        onClick={() => setOpen((current) => !current)}
      >
        Chat
        {!open && chat.unread > 0 && <span className="chat-unread">{chat.unread}</span>}
      </button>
    </div>
  );
}

function StartForm({ isGuest, onStart }) {
  const [name, setName] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    onStart(name.trim());
  };

  return (
    <form className="chat-start" onSubmit={handleSubmit}>
      <p>Do you have a question? Start a chat and a support agent will help you.</p>
      {isGuest && (
        <label>
          Your name (optional)
          <input
            value={name}
            maxLength={MAX_GUEST_NAME_LENGTH}
            autoComplete="name"
            onChange={(event) => setName(event.target.value)}
          />
        </label>
      )}
      <button type="submit" className="button">Start chat</button>
    </form>
  );
}

function statusText({ phase, conversation, agentName }) {
  if (phase === 'connecting') return 'Connecting…';
  if (conversation?.status === 'closed') return 'This chat has ended.';
  if (conversation?.status === 'waiting') {
    return 'Waiting for a support agent. You can already write your question.';
  }
  return agentName ? `You are chatting with ${agentName}.` : 'A support agent is in the chat.';
}

function Conversation({ chat, onSend, onRetry, onStartAgain }) {
  const listRef = useRef(null);
  const closed = chat.conversation?.status === 'closed';

  // Keep the newest message in view
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [chat.messages.length]);

  return (
    <>
      {chat.phase === 'failed' ? (
        <div role="alert" className="chat-status status-error">
          {chat.error}{' '}
          <button type="button" className="chat-link" onClick={onRetry}>Try again</button>
        </div>
      ) : (
        <p role="status" className="chat-status">{statusText(chat)}</p>
      )}
      <ul ref={listRef} className="chat-messages" role="log" aria-label="Messages" tabIndex={0}>
        {chat.messages.map((message) => {
          const fromAgent = message.senderType === 'agent';
          return (
            <li key={message._id} className={fromAgent ? 'chat-message' : 'chat-message chat-message-own'}>
              <span className="chat-message-sender">
                {fromAgent ? chat.agentName ?? 'Support agent' : 'You'}
              </span>
              {/* React escapes the text, so HTML in a message is shown and never run */}
              <span className="chat-message-text">{message.text}</span>
            </li>
          );
        })}
      </ul>
      {closed ? (
        <div className="chat-form">
          <button type="button" className="button" onClick={onStartAgain}>Start a new chat</button>
        </div>
      ) : (
        <MessageForm disabled={chat.phase !== 'ready'} onSend={onSend} />
      )}
    </>
  );
}

function MessageForm({ disabled, onSend }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const message = text.trim();
    if (!message || sending || disabled) return;

    setSending(true);
    setError(null);
    try {
      await onSend(message);
      // Keep anything that was typed while the message was being sent
      setText((current) => (current === text ? '' : current));
    } catch (err) {
      setError(`Your message was not sent. ${err.message}`);
    } finally {
      setSending(false);
    }
  };

  return (
    <form className="chat-form" onSubmit={handleSubmit}>
      {error && <p role="alert" className="chat-form-error status-error">{error}</p>}
      <input
        aria-label="Your message"
        placeholder="Write a message"
        value={text}
        maxLength={MAX_MESSAGE_LENGTH}
        autoComplete="off"
        autoFocus
        onChange={(event) => setText(event.target.value)}
      />
      <button type="submit" className="button" disabled={disabled || sending || !text.trim()}>
        Send
      </button>
    </form>
  );
}
