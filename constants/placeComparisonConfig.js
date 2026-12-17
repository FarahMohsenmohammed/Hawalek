// Time ranges the owner can compare. The key is what the client sends,
// the value is the number of days counted back from now.
const COMPARISON_TIME_RANGES = Object.freeze({
    last_7_days: 7,
    last_30_days: 30,
    last_90_days: 90
});

// A comparison needs at least two places.
const MIN_PLACES_TO_COMPARE = 2;

// Weights used to calculate "overall performance" (0-100).
// They must add up to 1.
const PERFORMANCE_WEIGHTS = Object.freeze({
    totalVisits: 0.3,
    pageViews: 0.2,
    returnVisits: 0.15,
    reviews: 0.2,
    buttonClicks: 0.15
});

module.exports = {
    COMPARISON_TIME_RANGES,
    MIN_PLACES_TO_COMPARE,
    PERFORMANCE_WEIGHTS
};