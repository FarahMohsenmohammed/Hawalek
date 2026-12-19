const mongoose = require('mongoose');
const Review = require('../models/Review');
const ReviewSentiment = require('../models/ReviewSentiment');
const { classifySentiment } = require('./sentimentModelService');
const {
    SENTIMENT_STATUSES,
    SENTIMENT_RETRY
} = require('../constants/sentimentConfig');

const MAX_ERROR_LENGTH = 500;

// The comment of the review is the only thing that is analysed.
const getCommentText = (review) =>
    typeof review?.comment === 'string' ? review.comment.trim() : '';

// Wait 1, 2, 4, 8 ... minutes (see SENTIMENT_RETRY.baseDelayMs).
const calculateBackoffMs = (attempts) =>
    SENTIMENT_RETRY.baseDelayMs * 2 ** Math.max(attempts - 1, 0);

// ==========================================
// RUN ONE ANALYSIS
// ==========================================

// Takes the record so two runs can never analyse it at the same time.
const claimRecord = (sentimentId) =>
    ReviewSentiment.findOneAndUpdate(
        {
            _id: sentimentId,
            status: {
                $in: [SENTIMENT_STATUSES.PENDING, SENTIMENT_STATUSES.FAILED]
            },
            attempts: { $lt: SENTIMENT_RETRY.maxAttempts }
        },
        {
            $set: {
                status: SENTIMENT_STATUSES.PROCESSING,
                claimToken: new mongoose.Types.ObjectId()
            },
            $inc: { attempts: 1 }
        },
        { new: true }
    );

// The claimToken filter makes sure a slow run cannot overwrite a newer one.
const saveResult = (record, result) =>
    ReviewSentiment.findOneAndUpdate(
        { _id: record._id, claimToken: record.claimToken },
        {
            $set: {
                status: SENTIMENT_STATUSES.COMPLETED,
                label: result.label,
                confidence: result.confidence,
                scores: result.scores,
                modelName: result.modelName,
                analyzedAt: new Date()
            },
            $unset: { lastError: '', claimToken: '' }
        },
        { new: true }
    );

const saveFailure = (record, message, { retryable = true } = {}) =>
    ReviewSentiment.findOneAndUpdate(
        { _id: record._id, claimToken: record.claimToken },
        {
            $set: {
                status: SENTIMENT_STATUSES.FAILED,
                // A failure that cannot be fixed by retrying uses up all attempts.
                attempts: retryable
                    ? record.attempts
                    : SENTIMENT_RETRY.maxAttempts,
                lastError: String(message).slice(0, MAX_ERROR_LENGTH),
                nextRetryAt: new Date(
                    Date.now() + calculateBackoffMs(record.attempts)
                )
            },
            $unset: { claimToken: '' }
        },
        { new: true }
    );

// Analyses one stored record. Returns the updated record, or null when the
// record was not available (already taken, finished or out of attempts).
const processSentiment = async (sentimentId) => {
    const record = await claimRecord(sentimentId);

    if (!record) {
        return null;
    }

    try {
        // Always read the current comment, it may have been edited.
        const review = await Review.findById(record.review)
            .select('comment')
            .lean();
        const text = getCommentText(review);

        if (!text) {
            return await saveFailure(
                record,
                'Review not found or it has no comment.',
                { retryable: false }
            );
        }

        const result = await classifySentiment(text);

        return await saveResult(record, result);
    } catch (error) {
        return saveFailure(record, error.message);
    }
};

// ==========================================
// SCHEDULE / REMOVE
// ==========================================

// Registers a saved (or edited) review for sentiment analysis and starts the
// analysis in the background.
// It never throws, so the review is saved even when sentiment analysis is
// unavailable. Failed analyses are retried by the retry job.
const scheduleSentimentAnalysis = async (review) => {
    try {
        if (!getCommentText(review)) {
            // A review without a comment has no sentiment.
            await ReviewSentiment.deleteOne({ review: review._id });
            return null;
        }

        const record = await ReviewSentiment.findOneAndUpdate(
            { review: review._id },
            {
                $set: {
                    place: review.place,
                    reviewCreatedAt: review.createdAt,
                    status: SENTIMENT_STATUSES.PENDING,
                    attempts: 0,
                    nextRetryAt: new Date()
                },
                // Forget any result of an older version of the comment.
                $unset: {
                    label: '',
                    confidence: '',
                    scores: '',
                    modelName: '',
                    lastError: '',
                    analyzedAt: '',
                    claimToken: ''
                }
            },
            { upsert: true, new: true }
        );

        setImmediate(() => {
            processSentiment(record._id).catch(error => {
                console.error(
                    '[Sentiment] Analysis failed:',
                    error.message
                );
            });
        });

        return record;
    } catch (error) {
        console.error('[Sentiment] Could not schedule analysis:', error.message);
        return null;
    }
};

// Deletes the sentiment of a deleted review. Never throws.
const removeReviewSentiment = async (reviewId) => {
    try {
        await ReviewSentiment.deleteOne({ review: reviewId });
    } catch (error) {
        console.error('[Sentiment] Could not remove sentiment:', error.message);
    }
};

// ==========================================
// RETRY
// ==========================================

// Puts analyses stuck in "processing" (for example after a server restart)
// back in the queue.
const releaseStuckRecords = () =>
    ReviewSentiment.updateMany(
        {
            status: SENTIMENT_STATUSES.PROCESSING,
            updatedAt: {
                $lt: new Date(Date.now() - SENTIMENT_RETRY.stuckAfterMs)
            }
        },
        {
            $set: {
                status: SENTIMENT_STATUSES.PENDING,
                nextRetryAt: new Date()
            },
            $unset: { claimToken: '' }
        }
    );

// Runs the analyses that are waiting or failed and are due for a new attempt.
// They run one after the other so the model service is not flooded.
const retryPendingSentiments = async () => {
    await releaseStuckRecords();

    const dueRecords = await ReviewSentiment.find({
        status: {
            $in: [SENTIMENT_STATUSES.PENDING, SENTIMENT_STATUSES.FAILED]
        },
        attempts: { $lt: SENTIMENT_RETRY.maxAttempts },
        nextRetryAt: { $lte: new Date() }
    })
        .sort({ nextRetryAt: 1 })
        .limit(SENTIMENT_RETRY.batchSize)
        .select('_id')
        .lean();

    const summary = { processed: 0, completed: 0, failed: 0 };

    for (const { _id } of dueRecords) {
        const record = await processSentiment(_id);

        if (!record) {
            continue;
        }

        summary.processed += 1;

        if (record.status === SENTIMENT_STATUSES.COMPLETED) {
            summary.completed += 1;
        } else {
            summary.failed += 1;
        }
    }

    return summary;
};

module.exports = {
    scheduleSentimentAnalysis,
    removeReviewSentiment,
    processSentiment,
    retryPendingSentiments
};
