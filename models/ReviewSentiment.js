const mongoose = require('mongoose');
const {
    SENTIMENT_LABEL_VALUES,
    SENTIMENT_STATUSES
} = require('../constants/sentimentConfig');

// Sentiment of one review. It lives in its own collection so the review and
// its star rating are never changed by the sentiment analysis.
const reviewSentimentSchema = new mongoose.Schema(
    {
        review: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Review',
            required: true,
            unique: true
        },

        place: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Place',
            required: true
        },

        // Copied from the review so the analytics do not need a join.
        reviewCreatedAt: {
            type: Date,
            required: true
        },

        status: {
            type: String,
            enum: Object.values(SENTIMENT_STATUSES),
            default: SENTIMENT_STATUSES.PENDING,
            required: true
        },

        // Only set when status is "completed".
        label: {
            type: String,
            enum: SENTIMENT_LABEL_VALUES
        },

        confidence: {
            type: Number,
            min: 0,
            max: 1
        },

        scores: {
            positive: Number,
            neutral: Number,
            negative: Number
        },

        modelName: String,

        attempts: {
            type: Number,
            default: 0,
            min: 0
        },

        lastError: String,

        nextRetryAt: {
            type: Date,
            default: Date.now
        },

        // Identifies the run that owns the record, so a slow run can never
        // overwrite the result of a newer one (for example after an edit).
        claimToken: mongoose.Schema.Types.ObjectId,

        analyzedAt: Date
    },
    { timestamps: true }
);

// Analytics of one place.
reviewSentimentSchema.index({ place: 1, status: 1, reviewCreatedAt: 1 });

// Retry job.
reviewSentimentSchema.index({ status: 1, nextRetryAt: 1 });

module.exports = mongoose.model('ReviewSentiment', reviewSentimentSchema);
