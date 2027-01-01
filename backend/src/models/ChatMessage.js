const mongoose = require('mongoose');

const SENDER_TYPES = ['customer', 'guest', 'agent'];
const MAX_MESSAGE_LENGTH = 1000;

const chatMessageSchema = new mongoose.Schema(
    {
        conversation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Conversation',
            required: [true, 'Conversation is required'],
        },

        senderType: {
            type: String,
            enum: {
                values: SENDER_TYPES,
                message: 'Sender type must be one of: ' + SENDER_TYPES.join(', '),
            },
            required: [true, 'Sender type is required'],
        },

        // Empty for guests, who have no user account
        sender: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null,
        },

        // Stored as plain text. The frontend must render it as text, never as HTML.
        text: {
            type: String,
            required: [true, 'Message text is required'],
            trim: true,
            maxlength: [MAX_MESSAGE_LENGTH, `Message must be at most ${MAX_MESSAGE_LENGTH} characters`],
        },
    },
    { timestamps: true }
);

// Message history of a conversation, oldest first
chatMessageSchema.index({ conversation: 1, createdAt: 1 });

const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema);

module.exports = ChatMessage;
module.exports.SENDER_TYPES = SENDER_TYPES;
module.exports.MAX_MESSAGE_LENGTH = MAX_MESSAGE_LENGTH;
