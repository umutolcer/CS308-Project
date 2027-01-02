// What the chat window can show:
//   idle        no chat yet, the start form is shown
//   connecting  opening the chat, or reconnecting after the connection dropped
//   ready       messages can be sent
//   failed      the chat could not be opened, "Try again" is shown
export const initialChat = {
  phase: 'idle',
  conversation: null,
  messages: [],
  agentName: null,
  unread: 0,
  error: null,
};

// Adds messages that are not in the list yet, oldest first. The same message can
// arrive twice: once live and once in the history after a reconnect.
export function mergeMessages(current, incoming) {
  const known = new Set(current.map((message) => message._id));
  const added = incoming.filter((message) => !known.has(message._id));
  return [...current, ...added].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

function countNewFromAgent(before, after) {
  const fromAgent = (messages) => messages.filter((message) => message.senderType === 'agent').length;
  return fromAgent(after) - fromAgent(before);
}

export function chatReducer(state, action) {
  switch (action.type) {
    case 'connecting':
      return { ...state, phase: 'connecting', error: null };

    case 'opened': {
      const sameChat = state.conversation?._id === action.conversation._id;
      const before = sameChat ? state.messages : [];
      const messages = mergeMessages(before, action.messages);
      return {
        ...state,
        phase: 'ready',
        conversation: action.conversation,
        messages,
        agentName: sameChat ? state.agentName : null,
        // After a reconnect, count what was missed. The history of a reopened page is not new.
        unread: sameChat ? state.unread + countNewFromAgent(before, messages) : 0,
        error: null,
      };
    }

    case 'claimed':
      if (state.conversation?._id !== action.conversationId) return state;
      return {
        ...state,
        conversation: { ...state.conversation, status: 'active' },
        agentName: action.agentName,
      };

    case 'message': {
      if (state.conversation?._id !== action.message.conversation) return state;
      const messages = mergeMessages(state.messages, [action.message]);
      return {
        ...state,
        messages,
        unread: state.unread + countNewFromAgent(state.messages, messages),
      };
    }

    case 'ended':
      return { ...state, conversation: { ...state.conversation, status: 'closed' } };

    case 'read':
      return state.unread === 0 ? state : { ...state, unread: 0 };

    case 'failed':
      return { ...state, phase: 'failed', error: action.error };

    case 'reset':
      return initialChat;

    default:
      return state;
  }
}
