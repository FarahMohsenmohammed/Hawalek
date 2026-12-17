const getTimeRange = require('./getTimeRange');

// Like getTimeRange, but no range at all means "all time".
const resolveTimeRange = (range, now = new Date()) => {
    if (range === undefined) {
        return { startDate: new Date(0), endDate: now };
    }

    return getTimeRange(range, now);
};

module.exports = resolveTimeRange;
