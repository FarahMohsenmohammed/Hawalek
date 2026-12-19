const createHttpError = require('./createHttpError');
const isObjectIdString = require('./isObjectIdString');
const {
    SENTIMENT_FILTERS,
    SENTIMENT_TIME_RANGES,
    SENTIMENT_GROUPINGS,
    SENTIMENT_DISPLAY_MODES,
    SENTIMENT_QUERY_DEFAULTS
} = require('../constants/sentimentConfig');

// Reads one option. Missing means the default. Anything else must be one of
// the allowed values (hasOwn/includes on strings only, so arrays, objects and
// names such as "constructor" are rejected).
const readOption = (query, name, allowedValues) => {
    const value = query[name];

    if (value === undefined) {
        return SENTIMENT_QUERY_DEFAULTS[name];
    }

    if (typeof value !== 'string' || !allowedValues.includes(value)) {
        throw createHttpError(
            `${name} must be one of: ${allowedValues.join(', ')}.`,
            422
        );
    }

    return value;
};

// Validates the query of the sentiment analytics endpoint.
const parseSentimentQuery = (query) => {
    if (!isObjectIdString(query.placeId)) {
        throw createHttpError('placeId must be a valid place id.', 422);
    }

    return {
        placeId: query.placeId,
        sentiment: readOption(
            query,
            'sentiment',
            Object.values(SENTIMENT_FILTERS)
        ),
        range: readOption(query, 'range', Object.keys(SENTIMENT_TIME_RANGES)),
        grouping: readOption(
            query,
            'grouping',
            Object.values(SENTIMENT_GROUPINGS)
        ),
        mode: readOption(query, 'mode', Object.values(SENTIMENT_DISPLAY_MODES))
    };
};

module.exports = parseSentimentQuery;
