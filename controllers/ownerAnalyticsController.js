const {
    comparePlaces: comparePlacesForOwner
} = require('../services/placeComparisonService');
const {
    getOwnerPlacesKpis
} = require('../services/placeKpiService');
const {
    getOwnerPlacesVisitTrends
} = require('../services/placeVisitTrendsService');
const {
    parsePlaceIds,
    parseSelectAll
} = require('../utils/parseComparisonQuery');
const {
    getOwnerPlacesUserDistribution
} = require('../services/placeUserDistributionService');
const {
    getPlaceSentimentAnalytics
} = require('../services/placeSentimentAnalyticsService');
const {
    exportPlaceAnalytics: createPlaceAnalyticsExport
} = require('../services/placeAnalyticsExportService');
const {
    getPlaceAnalyticsOverview: fetchPlaceAnalyticsOverview
} = require('../services/placeAnalyticsOverviewService');
const keepUnlockedPlaces = require('../utils/keepUnlockedPlaces');
const createHttpError = require('../utils/createHttpError');
const {
    ANALYTICS_ITEMS,
    ANALYTICS_ITEM_LABELS
} = require('../constants/analyticsItemsConfig');

// ==========================================
// OWNER - COMPARE PLACES PERFORMANCE
// ==========================================
// Query: range=last_7_days|last_30_days|last_90_days
//        placeIds=id1,id2,...   OR   selectAll=true

exports.comparePlaces = async (req, res, next) => {
    try {

        const { ownedPlaceIds, unlockedPlaceIds } = req.analyticsAccess;

        let placeIds = parsePlaceIds(req.query.placeIds);
        let selectAll = parseSelectAll(req.query.selectAll);

        if (selectAll === true && placeIds === undefined) {

            // "All my places" means all places whose plan includes the comparison.
            placeIds = [...unlockedPlaceIds];
            selectAll = false;

        } else if (
            placeIds !== undefined &&
            placeIds.some(id =>
                ownedPlaceIds.has(id.toLowerCase()) &&
                !unlockedPlaceIds.has(id.toLowerCase())
            )
        ) {

            throw createHttpError(
                `Your subscription plan does not include ${ANALYTICS_ITEM_LABELS[ANALYTICS_ITEMS.PLACE_COMPARISON]} for one or more selected places.`,
                403
            );
        }

        const comparison = await comparePlacesForOwner({
            ownerId: req.userId,
            range: req.query.range,
            placeIds,
            selectAll
        });

        res.status(200).json(comparison);

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// OWNER - PLACE KPIs
// ==========================================
// Query (all optional): range=last_7_days|last_30_days|last_90_days
//                       placeId=<one of my places>
// No range means all time. No placeId means all of my places.

exports.getPlaceKpis = async (req, res, next) => {
    try {

        const kpis = await getOwnerPlacesKpis({
            ownerId: req.userId,
            range: req.query.range,
            placeId: req.query.placeId
        });

        res.status(200).json(
            keepUnlockedPlaces(kpis, req.analyticsAccess.unlockedPlaceIds)
        );

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// OWNER - HOURLY VISITS AND WEEKLY GROWTH
// ==========================================
// Query (all optional): range=last_7_days|last_30_days|last_90_days
//                       placeId=<one of my places>
// range limits the hourly visits only. No range means all time.

exports.getPlaceVisitTrends = async (req, res, next) => {
    try {

        const visitTrends = await getOwnerPlacesVisitTrends({
            ownerId: req.userId,
            range: req.query.range,
            placeId: req.query.placeId
        });

        res.status(200).json(
            keepUnlockedPlaces(visitTrends, req.analyticsAccess.unlockedPlaceIds)
        );

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};
// ==========================================
// OWNER - USER DISTRIBUTION BY CITY
// ==========================================
// Query (optional): placeId=<one of my places>
// No placeId means all of my places.

exports.getPlaceUserDistribution = async (req, res, next) => {
    try {

        const distribution = await getOwnerPlacesUserDistribution({
            ownerId: req.userId,
            placeId: req.query.placeId
        });

        res.status(200).json(
            keepUnlockedPlaces(distribution, req.analyticsAccess.unlockedPlaceIds)
        );

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// OWNER - REVIEW SENTIMENT OVER TIME
// ==========================================
// Query: placeId=<one of my places>            (required)
//        sentiment=all|positive|neutral|negative
//        range=last_7_days|last_30_days|last_90_days|last_1_year
//        grouping=daily|weekly|monthly
//        mode=count|percentage
// Everything except placeId is optional.

exports.getPlaceSentiment = async (req, res, next) => {
    try {

        const sentiment = await getPlaceSentimentAnalytics({
            ownerId: req.userId,
            query: req.query
        });

        res.status(200).json(sentiment);

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// OWNER - EXPORT ANALYTICS OF ONE PLACE
// ==========================================
// Query: placeId=<one of my places>             (required)
//        format=xlsx|csv                         (required)
//        range=last_7_days|last_30_days|last_90_days   (KPIs and visits)
//        sentiment=all|positive|neutral|negative
//        sentimentRange=last_7_days|last_30_days|last_90_days|last_1_year
//        grouping=daily|weekly|monthly
//        mode=count|percentage
// Only the analytics unlocked by the subscription of the place are exported.

exports.exportPlaceAnalytics = async (req, res, next) => {
    try {

        const { fileName, contentType, buffer } =
            await createPlaceAnalyticsExport({
                ownerId: req.userId,
                query: req.query
            });

        res.set({
            'Content-Type': contentType,
            'Content-Disposition': `attachment; filename="${fileName}"`,
            'Content-Length': buffer.length,
            'Cache-Control': 'no-store'
        });

        res.status(200).send(buffer);

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// OWNER - ANALYTICS OF ONE PLACE (UNLOCKED ITEMS ONLY)
// ==========================================
// Query: placeId=<one of my places>             (required)
//        range=last_7_days|last_30_days|last_90_days   (KPIs and visits)
//        sentiment=all|positive|neutral|negative
//        sentimentRange=last_7_days|last_30_days|last_90_days|last_1_year
//        grouping=daily|weekly|monthly
//        mode=count|percentage
// The response has only the analytics items unlocked by the subscription
// plan of the place. Locked items are not in it.

exports.getPlaceOverview = async (req, res, next) => {
    try {

        const overview = await fetchPlaceAnalyticsOverview({
            ownerId: req.userId,
            query: req.query
        });

        res.status(200).json(overview);

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};
