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

// ==========================================
// OWNER - COMPARE PLACES PERFORMANCE
// ==========================================
// Query: range=last_7_days|last_30_days|last_90_days
//        placeIds=id1,id2,...   OR   selectAll=true

exports.comparePlaces = async (req, res, next) => {
    try {

        const comparison = await comparePlacesForOwner({
            ownerId: req.userId,
            range: req.query.range,
            placeIds: parsePlaceIds(req.query.placeIds),
            selectAll: parseSelectAll(req.query.selectAll)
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

        res.status(200).json(kpis);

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

        res.status(200).json(visitTrends);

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

        res.status(200).json(distribution);

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};