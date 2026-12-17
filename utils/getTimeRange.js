const createHttpError = require('./createHttpError');
const {
    COMPARISON_TIME_RANGES
} = require('../constants/placeComparisonConfig');

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

// Turns "last_30_days" into { startDate, endDate } counted back from now.
const getTimeRange = (range, now = new Date()) => {
    // hasOwn is needed so inherited names such as "constructor" are rejected.
    if (
        typeof range !== 'string' ||
        !Object.hasOwn(COMPARISON_TIME_RANGES, range)
    ) {
        throw createHttpError(
            `range must be one of: ${Object.keys(COMPARISON_TIME_RANGES).join(', ')}.`,
            422
        );
    }

    const days = COMPARISON_TIME_RANGES[range];

    return {
        startDate: new Date(now.getTime() - days * MILLISECONDS_PER_DAY),
        endDate: now
    };
};

module.exports = getTimeRange;