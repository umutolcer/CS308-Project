const mongoose = require('mongoose');

// waiting: in the queue, no agent yet
// active:  claimed by a support agent
// closed:  finished; the customer starts a new conversation next time
const CONVERSATION_STATUSES = ['waiting', 'active', 'closed'];
const MAX_GUEST_NAME_LENGTH = 50;

// A conversation belongs to either a logged-in customer or a guest.
// Guests are identified by a random id that the browser generates and keeps.
const conversationSchema = new mongoose.Schema(
    {
        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null,
        },

        guestId: {
            type: String,
            trim: true,
            default: null,
        },

        guestName: {
            type: String,
            trim: true,
            maxlength: [MAX_GUEST_NAME_LENGTH, `Guest name must be at most ${MAX_GUEST_NAME_LENGTH} characters`],
            default: null,
        },

        agent: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null,
        },

        status: {
            type: String,
            enum: {
                values: CONVERSATION_STATUSES,
                message: 'Status must be one of: ' + CONVERSATION_STATUSES.join(', '),
            },
            default: 'waiting',
        },

        claimedAt: { type: Date, default: null },
        closedAt: { type: Date, default: null },
    },
    { timestamps: true }
);

// Exactly one owner: a customer or a guest
conversationSchema.pre('validate', function checkOwner() {
    const hasCustomer = Boolean(this.customer);
    const hasGuest = Boolean(this.guestId);

    if (hasCustomer === hasGuest) {
        this.invalidate('customer', 'A conversation needs either a customer or a guest, not both');
    }
});

// The waiting queue, oldest first
conversationSchema.index({ status: 1, createdAt: 1 });
// "Open conversation of this customer / guest"
conversationSchema.index({ customer: 1, status: 1 });
conversationSchema.index({ guestId: 1, status: 1 });

const Conversation = mongoose.model('Conversation', conversationSchema);

module.exports = Conversation;
module.exports.CONVERSATION_STATUSES = CONVERSATION_STATUSES;
module.exports.MAX_GUEST_NAME_LENGTH = MAX_GUEST_NAME_LENGTH;
