// Popularity is calculated from the last 30 days of data.
const POPULARITY_WINDOW_DAYS = 30;

// Weights used to calculate the Popularity Score (0-100).
// They must add up to 1.
//   visits          -> Total Visits = Page Views + Return Visits
//   positiveReviews -> reviews classified as Positive by Sentiment Analysis
const POPULARITY_WEIGHTS = Object.freeze({
    visits: 0.7,
    positiveReviews: 0.3
});

// How many Places per governorate the API returns when no limit is sent.
const DEFAULT_POPULAR_PLACES_LIMIT = 10;
const MAX_POPULAR_PLACES_LIMIT = 50;

module.exports = {
    POPULARITY_WINDOW_DAYS,
    POPULARITY_WEIGHTS,
    DEFAULT_POPULAR_PLACES_LIMIT,
    MAX_POPULAR_PLACES_LIMIT
};
