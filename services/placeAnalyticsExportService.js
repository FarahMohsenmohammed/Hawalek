const createHttpError = require('../utils/createHttpError');
const parseAnalyticsExportQuery = require('../utils/parseAnalyticsExportQuery');
const buildAnalyticsExportTables = require('../utils/buildAnalyticsExportTables');
const { renderCsv, renderXlsx } = require('./analyticsFileService');
const {
    buildPlaceAnalyticsOverview
} = require('./placeAnalyticsOverviewService');
const {
    EXPORT_FORMATS,
    EXPORT_FORMAT_DETAILS
} = require('../constants/analyticsExportConfig');

// Exports the analytics of ONE place of the owner as an Excel or CSV file.
//
// The data comes from the place overview, so the file has exactly the
// analytics items unlocked by the subscription plan of the place, with the
// selected filters. Locked items are not in the file.
// Returns { fileName, contentType, buffer }.
const exportPlaceAnalytics = async (
    { ownerId, query, now = new Date() },
    dependencies
) => {
    // Cheap input checks first, before any database work.
    const options = parseAnalyticsExportQuery(query);

    const overview = await buildPlaceAnalyticsOverview(
        { ownerId, options, now },
        dependencies
    );

    if (Object.keys(overview.analytics).length === 0) {
        throw createHttpError(
            'Your subscription plan has no analytics that can be exported.',
            403
        );
    }

    const tables = buildAnalyticsExportTables({
        place: overview.place,
        generatedAt: now,
        filters: overview.filters,
        data: overview.analytics
    });

    const { extension, contentType } = EXPORT_FORMAT_DETAILS[options.format];
    const buffer =
        options.format === EXPORT_FORMATS.CSV
            ? renderCsv(tables)
            : await renderXlsx(tables, { generatedAt: now });

    return {
        fileName: `analytics-${options.placeId}-${now.toISOString().slice(0, 10)}.${extension}`,
        contentType,
        buffer
    };
};

module.exports = {
    exportPlaceAnalytics
};
