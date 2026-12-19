const Place = require('../models/Place');
const createHttpError = require('../utils/createHttpError');
const parseAnalyticsExportQuery = require('../utils/parseAnalyticsExportQuery');
const getUnlockedAnalyticsSections = require('../utils/getUnlockedAnalyticsSections');
const buildAnalyticsExportTables = require('../utils/buildAnalyticsExportTables');
const { renderCsv, renderXlsx } = require('./analyticsFileService');
const {
    getOwnerPlacesKpis
} = require('./placeKpiService');
const {
    getOwnerPlacesVisitTrends
} = require('./placeVisitTrendsService');
const {
    getOwnerPlacesUserDistribution
} = require('./placeUserDistributionService');
const {
    getPlaceSentimentAnalytics
} = require('./placeSentimentAnalyticsService');
const {
    EXPORT_FORMATS,
    EXPORT_FORMAT_DETAILS,
    ANALYTICS_SECTIONS
} = require('../constants/analyticsExportConfig');

const defaultDependencies = {
    Place,
    getOwnerPlacesKpis,
    getOwnerPlacesVisitTrends,
    getOwnerPlacesUserDistribution,
    getPlaceSentimentAnalytics
};

// A place that does not exist and a place of another owner give the same
// answer, so ids of other owners' places cannot be discovered.
const findOwnedPlace = async (ownerId, placeId, PlaceModel) => {
    const place = await PlaceModel.findOne({ _id: placeId, owner: ownerId })
        .select('placeName subscriptionStatus subscriptionExpiresAt')
        .lean();

    if (!place) {
        throw createHttpError(
            'This place does not belong to your account.',
            403
        );
    }

    return place;
};

// The analytics services answer for a list of places. The export keeps only
// the entry of the selected place, so no other place can end up in the file.
const pickSelectedPlace = (result, placeId) => {
    const selected = result.places.find(item => item.placeId === placeId);

    if (!selected) {
        throw createHttpError('Analytics of this place are not available.', 500);
    }

    return { ...result, place: selected };
};

// Reads the analytics of the unlocked sections, with the dashboard filters.
// All sections use the same "now", so their periods match.
const collectAnalytics = async (
    { ownerId, options, sections, now },
    dependencies
) => {
    const { placeId, range } = options;

    const collectors = {
        [ANALYTICS_SECTIONS.KPIS]: async () => [
            'kpis',
            pickSelectedPlace(
                await dependencies.getOwnerPlacesKpis({ ownerId, placeId, range, now }),
                placeId
            )
        ],
        [ANALYTICS_SECTIONS.VISIT_TRENDS]: async () => [
            'visitTrends',
            pickSelectedPlace(
                await dependencies.getOwnerPlacesVisitTrends({ ownerId, placeId, range, now }),
                placeId
            )
        ],
        [ANALYTICS_SECTIONS.USER_DISTRIBUTION]: async () => [
            'userDistribution',
            pickSelectedPlace(
                await dependencies.getOwnerPlacesUserDistribution({ ownerId, placeId }),
                placeId
            )
        ],
        [ANALYTICS_SECTIONS.SENTIMENT]: async () => [
            'sentiment',
            await dependencies.getPlaceSentimentAnalytics({
                ownerId,
                now,
                query: {
                    placeId,
                    sentiment: options.sentiment,
                    range: options.sentimentRange,
                    grouping: options.grouping,
                    mode: options.mode
                }
            })
        ]
    };

    const entries = await Promise.all(
        sections.map(section => collectors[section]())
    );

    return Object.fromEntries(entries);
};

// Exports the analytics of ONE place of the owner as an Excel or CSV file.
//
// Steps: validate the query, check that the place belongs to the owner, keep
// only the analytics items unlocked by the subscription, read them with the
// selected filters, build the tables and render the file.
// Returns { fileName, contentType, buffer }.
const exportPlaceAnalytics = async (
    { ownerId, query, now = new Date() },
    dependencies = defaultDependencies
) => {
    // Cheap input checks first, before any database work.
    const options = parseAnalyticsExportQuery(query);

    const place = await findOwnedPlace(ownerId, options.placeId, dependencies.Place);
    const sections = getUnlockedAnalyticsSections(place, now);

    if (sections.length === 0) {
        throw createHttpError(
            'This place has no active subscription, so its analytics cannot be exported.',
            403
        );
    }

    const data = await collectAnalytics(
        { ownerId, options, sections, now },
        dependencies
    );

    const tables = buildAnalyticsExportTables({
        place: { id: options.placeId, name: place.placeName },
        generatedAt: now,
        filters: options,
        sections,
        data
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
