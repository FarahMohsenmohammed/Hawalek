const {
    PERFORMANCE_WEIGHTS
} = require('../constants/placeComparisonConfig');

// The best value of every metric among the given places.
const getHighestValues = (metricsList) => {
    const highestValues = {};

    for (const metricName of Object.keys(PERFORMANCE_WEIGHTS)) {
        highestValues[metricName] = Math.max(
            0,
            ...metricsList.map(metrics => metrics[metricName])
        );
    }

    return highestValues;
};

// Performance score from 0 to 100.
// Each metric is measured against the best value among the places being
// scored, then multiplied by its weight. A metric nobody has any data for
// adds nothing. The counts of a place never change; only its score depends
// on the other places.
const calculateOverallPerformance = (metrics, highestValues) => {
    let score = 0;

    for (const [metricName, weight] of Object.entries(PERFORMANCE_WEIGHTS)) {
        if (highestValues[metricName] > 0) {
            score += weight * (metrics[metricName] / highestValues[metricName]);
        }
    }

    return Math.round(score * 1000) / 10;
};

module.exports = {
    getHighestValues,
    calculateOverallPerformance
};