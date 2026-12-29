# Support chat (Socket.IO)

The chat runs on the same port as the REST API (`http://localhost:5000`). Use `socket.io-client` v4.

## Connecting

Send who you are in the handshake `auth`:

```js
import { io } from 'socket.io-client';

// Logged-in customer or support agent: the same JWT as the REST API
const socket = io(API_URL, { auth: { token } });

// Guest: a random id the browser keeps (e.g. in localStorage), 16–64 chars of A-Z a-z 0-9 _ -
const socket = io(API_URL, { auth: { guestId: crypto.randomUUID() } });
```

The connection is refused (`connect_error`) when the token is invalid, the guest id is missing or malformed, or the user is a sales or product manager.

## Acknowledgements

Every event you emit answers through its callback (or `emitWithAck`):

```js
const res = await socket.emitWithAck('chat:start', { guestName: 'Ayşe' });
// success: { ok: true, ...data }
// failure: { ok: false, error: 'Readable message', code: 'bad_request' | 'forbidden' | 'not_found' | 'conflict' | 'server_error' }
```

## Customer / guest

| Emit | Payload | Ack data |
| --- | --- | --- |
| `chat:start` | `{ guestName? }` (guests only, max 50 chars) | `{ conversation, messages }` |
| `chat:message` | `{ conversationId, text }` (max 1000 chars) | `{ message }` |
| `chat:join` | `{ conversationId }` | `{ conversation, messages }` |

`chat:start` returns the open conversation if there is one, so calling it after a refresh resumes the chat instead of queueing again.

| Listen | Payload |
| --- | --- |
| `chat:claimed` | `{ conversationId, agentName }`: an agent took the conversation |
| `chat:message` | `{ message }`: a new message from the agent |

## Support agent

| Emit | Payload | Ack data |
| --- | --- | --- |
| `queue:list` | – | `{ conversations }` waiting, oldest first; `customer` is populated with `name` and `email` |
| `queue:claim` | `{ conversationId }` | `{ conversation, messages }`; `conflict` if another agent was faster |
| `chat:message` | `{ conversationId, text }` | `{ message }` |
| `chat:join` | `{ conversationId }` | `{ conversation, messages }` (after a reconnect) |

| Listen | Payload |
| --- | --- |
| `queue:new` | `{ conversation }`: a new conversation entered the queue |
| `queue:claimed` | `{ conversationId }`: another agent claimed it; remove it from the list |
| `chat:message` | `{ message }`: a new message from the customer |

## Data

- `conversation`: `{ _id, customer | guestId, guestName, agent, status: 'waiting' | 'active' | 'closed', claimedAt, createdAt }`
- `message`: `{ _id, conversation, senderType: 'customer' | 'guest' | 'agent', sender, text, createdAt }`

Message text is plain text. Render it as text, never as HTML.
