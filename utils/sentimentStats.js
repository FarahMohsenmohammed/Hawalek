const {
    SENTIMENT_LABEL_VALUES,
    SENTIMENT_FILTERS,
    SENTIMENT_DISPLAY_MODES
} = require('../constants/sentimentConfig');

const createEmptyCounts = () =>
    Object.fromEntries(SENTIMENT_LABEL_VALUES.map(label => [label, 0]));

const sumCounts = (counts) =>
    SENTIMENT_LABEL_VALUES.reduce((sum, label) => sum + counts[label], 0);

const mergeCounts = (countsList) => {
    const merged = createEmptyCounts();

    countsList.forEach(counts => {
        SENTIMENT_LABEL_VALUES.forEach(label => {
            merged[label] += counts[label];
        });
    });

    return merged;
};

// Percentage with two decimals. 0 when there is nothing to divide by.
const calculatePercentage = (count, total) =>
    total === 0 ? 0 : Math.round((count / total) * 10000) / 100;

// Values of one bucket (or of the whole period) for the selected options.
// The percentage is always calculated against ALL reviews with a completed
// analysis in the same bucket, even when a single sentiment is selected.
// Reviews without a completed analysis are not part of the counts at all.
const buildSentimentStats = (counts, { sentiment, mode }) => {
    const total = sumCounts(counts);
    const labels =
        sentiment === SENTIMENT_FILTERS.ALL
            ? SENTIMENT_LABEL_VALUES
            : [sentiment];

    const values = Object.fromEntries(
        labels.map(label => [
            label,
            mode === SENTIMENT_DISPLAY_MODES.PERCENTAGE
                ? calculatePercentage(counts[label], total)
                : counts[label]
        ])
    );

    return { total, values };
};

module.exports = {
    createEmptyCounts,
    mergeCounts,
    calculatePercentage,
    buildSentimentStats
};
