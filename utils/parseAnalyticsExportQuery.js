const createHttpError = require('./createHttpError');
const parseAnalyticsFiltersQuery = require('./parseAnalyticsFiltersQuery');
const { EXPORT_FORMATS } = require('../constants/analyticsExportConfig');

// Validates the query of the analytics export endpoint:
// the shared filters (see parseAnalyticsFiltersQuery) and
//   format  required  xlsx | csv
const parseAnalyticsExportQuery = (query) => {
    const filters = parseAnalyticsFiltersQuery(query);
    const formats = Object.values(EXPORT_FORMATS);

    if (typeof query.format !== 'string' || !formats.includes(query.format)) {
        throw createHttpError(`format must be one of: ${formats.join(', ')}.`, 422);
    }

    return { ...filters, format: query.format };
};

module.exports = parseAnalyticsExportQuery;
