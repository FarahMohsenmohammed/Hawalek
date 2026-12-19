const { SENTIMENT_GROUPINGS } = require('../constants/sentimentConfig');

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

const formatters = new Map();

const getFormatter = (timeZone) => {
    if (!formatters.has(timeZone)) {
        // The en-CA locale prints dates as YYYY-MM-DD.
        formatters.set(
            timeZone,
            new Intl.DateTimeFormat('en-CA', {
                timeZone,
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            })
        );
    }

    return formatters.get(timeZone);
};

const parseLocalDate = (localDate) => new Date(`${localDate}T00:00:00Z`);

const formatLocalDate = (date) => date.toISOString().slice(0, 10);

// Calendar date (YYYY-MM-DD) of a moment in the given time zone.
const toLocalDate = (moment, timeZone) => getFormatter(timeZone).format(moment);

// Adds (or subtracts) whole calendar days to a YYYY-MM-DD date.
const shiftLocalDate = (localDate, days) => {
    const date = parseLocalDate(localDate);
    date.setUTCDate(date.getUTCDate() + days);

    return formatLocalDate(date);
};

// First day of the bucket a date belongs to. Weeks start on Monday.
// This must stay identical to the bucket calculated by the database query.
const toBucketKey = (localDate, grouping) => {
    switch (grouping) {
        case SENTIMENT_GROUPINGS.DAILY:
            return localDate;

        case SENTIMENT_GROUPINGS.WEEKLY: {
            const daysSinceMonday =
                (parseLocalDate(localDate).getUTCDay() + 6) % 7;

            return shiftLocalDate(localDate, -daysSinceMonday);
        }

        case SENTIMENT_GROUPINGS.MONTHLY:
            return `${localDate.slice(0, 7)}-01`;

        default:
            throw new Error(`Unsupported grouping: ${grouping}`);
    }
};

// Every bucket between two dates (included), oldest first, empty ones too.
const buildBucketKeys = (fromLocalDate, toLocalDateValue, grouping) => {
    const keys = new Set();

    for (
        let day = fromLocalDate;
        day <= toLocalDateValue;
        day = shiftLocalDate(day, 1)
    ) {
        keys.add(toBucketKey(day, grouping));
    }

    return [...keys];
};

module.exports = {
    MILLISECONDS_PER_DAY,
    toLocalDate,
    shiftLocalDate,
    toBucketKey,
    buildBucketKeys
};
