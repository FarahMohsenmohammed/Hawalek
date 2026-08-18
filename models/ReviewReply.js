const mongoose = require('mongoose');

const reviewReplySchema = new mongoose.Schema(
    {
        review: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Review',
            required: true
        },

        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },

        replyText: {
            type: String,
            required: true,
            trim: true
        },

        repliedAt: {
            type: Date,
            default: Date.now
        },
        likedBy: [{
            type:
                mongoose.Schema.Types.ObjectId,
            ref: 'User'
        }]
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model(
    'ReviewReply',
    reviewReplySchema
);