const createHttpError = require('./createHttpError');
const isObjectIdString = require('./isObjectIdString');
const {
    EXPORT_FORMATS,
    EXPORT_TIME_RANGES
} = require('../constants/analyticsExportConfig');
const {
    SENTIMENT_FILTERS,
    SENTIMENT_TIME_RANGES,
    SENTIMENT_GROUPINGS,
    SENTIMENT_DISPLAY_MODES,
    SENTIMENT_QUERY_DEFAULTS
} = require('../constants/sentimentConfig');

// Reads one option. Missing means the fallback. Anything else must be one of
// the allowed values (strings only, so arrays and objects are rejected).
const readOption = (query, name, allowedValues, fallback) => {
    const value = query[name];

    if (value === undefined) {
        return fallback;
    }

    if (typeof value !== 'string' || !allowedValues.includes(value)) {
        throw createHttpError(
            `${name} must be one of: ${allowedValues.join(', ')}.`,
            422
        );
    }

    return value;
};

// Validates the query of the analytics export endpoint.
//
//   placeId        required  the place to export
//   format         required  xlsx | csv
//   range          optional  last_7_days | last_30_days | last_90_days
//                            (KPIs and visit trends; no range = all time)
//   sentiment      optional  all | positive | neutral | negative
//   sentimentRange optional  last_7_days | last_30_days | last_90_days | last_1_year
//                            (default: range, or last_30_days when no range)
//   grouping       optional  daily | weekly | monthly
//   mode           optional  count | percentage
const parseAnalyticsExportQuery = (query) => {
    if (!isObjectIdString(query.placeId)) {
        throw createHttpError('placeId must be a valid place id.', 422);
    }

    const formats = Object.values(EXPORT_FORMATS);
    const format = readOption(query, 'format', formats, undefined);

    if (format === undefined) {
        throw createHttpError(`format must be one of: ${formats.join(', ')}.`, 422);
    }

    const range = readOption(query, 'range', EXPORT_TIME_RANGES, undefined);

    return {
        placeId: query.placeId.toLowerCase(),
        format,
        range,
        sentiment: readOption(
            query,
            'sentiment',
            Object.values(SENTIMENT_FILTERS),
            SENTIMENT_QUERY_DEFAULTS.sentiment
        ),
        sentimentRange: readOption(
            query,
            'sentimentRange',
            Object.keys(SENTIMENT_TIME_RANGES),
            range ?? SENTIMENT_QUERY_DEFAULTS.range
        ),
        grouping: readOption(
            query,
            'grouping',
            Object.values(SENTIMENT_GROUPINGS),
            SENTIMENT_QUERY_DEFAULTS.grouping
        ),
        mode: readOption(
            query,
            'mode',
            Object.values(SENTIMENT_DISPLAY_MODES),
            SENTIMENT_QUERY_DEFAULTS.mode
        )
    };
};

module.exports = parseAnalyticsExportQuery;
