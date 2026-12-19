const mongoose = require('mongoose');
const { REVIEW_SENTIMENTS } = require('../constants/reviewSentiments');

const reviewSchema = new mongoose.Schema({
    place: { type: mongoose.Schema.Types.ObjectId, ref: 'Place', required: true }, // 👈 العلاقة هنا
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    rating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, default: '' },
    tags: [{ type: String }],
    helpfulCount: { type: Number, default: 0 },
    // Written by the Sentiment Analysis service. A review that has not been
    // classified yet has no sentiment, and is never counted as positive.
    sentiment: {
        type: String,
        enum: Object.values(REVIEW_SENTIMENTS),
        default: undefined
    },
    likedBy: [{
        type:
            mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }]
}, { timestamps: true });

// Used by Popular Places: positive reviews of a place inside a time range.
reviewSchema.index({ place: 1, sentiment: 1, createdAt: -1 });
module.exports = mongoose.model('Review', reviewSchema);