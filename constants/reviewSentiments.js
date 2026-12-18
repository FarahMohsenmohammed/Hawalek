// Result of the Sentiment Analysis service for a review.
// A review that has not been classified yet has no sentiment at all.
const REVIEW_SENTIMENTS = Object.freeze({
    POSITIVE: 'positive',
    NEUTRAL: 'neutral',
    NEGATIVE: 'negative'
});

module.exports = {
    REVIEW_SENTIMENTS
};
