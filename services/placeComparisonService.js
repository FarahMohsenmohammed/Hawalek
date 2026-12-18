const Place = require('../models/Place');
const createHttpError = require('../utils/createHttpError');
const isObjectIdString = require('../utils/isObjectIdString');
const getTimeRange = require('../utils/getTimeRange');
const { getPlaceMetrics } = require('./placeMetricsService');
const {
    getHighestValues,
    calculateOverallPerformance
} = require('./placePerformanceService');
const {
    MIN_PLACES_TO_COMPARE
} = require('../constants/placeComparisonConfig');

const defaultModels = {
    Place
};

const assertEnoughPlaces = (placesCount) => {
    if (placesCount < MIN_PLACES_TO_COMPARE) {
        throw createHttpError(
            `At least ${MIN_PLACES_TO_COMPARE} places are required for a comparison.`,
            422
        );
    }
};

const findAllOwnerPlaces = async (ownerId, PlaceModel) => {
    const places = await PlaceModel.find({ owner: ownerId })
        .select('_id placeName')
        .lean();

    assertEnoughPlaces(places.length);

    return places;
};

const findSelectedOwnerPlaces = async (ownerId, placeIds, PlaceModel) => {
    const hasOnlyValidIds =
        Array.isArray(placeIds) && placeIds.every(isObjectIdString);

    if (!hasOnlyValidIds) {
        throw createHttpError(
            'placeIds must be a list of valid place ids.',
            422
        );
    }

    // Lower-case first so the same id written twice in different cases
    // is counted once.
    const uniqueIds = [...new Set(placeIds.map(id => id.toLowerCase()))];

    assertEnoughPlaces(uniqueIds.length);

    // Only places owned by this owner can match. If any selected id is
    // missing from the result, it either does not exist or belongs to
    // someone else. Both cases return the same 403 so ids of other
    // owners' places cannot be discovered.
    const places = await PlaceModel.find({
        _id: { $in: uniqueIds },
        owner: ownerId
    })
        .select('_id placeName')
        .lean();

    if (places.length !== uniqueIds.length) {
        throw createHttpError(
            'One or more selected places do not belong to your account.',
            403
        );
    }

    return places;
};

// Returns the places (_id and placeName) the owner wants to compare.
// Use either placeIds (2 or more) or selectAll = true, not both.
const getPlacesToCompare = async (
    { ownerId, placeIds, selectAll = false },
    { Place: PlaceModel } = defaultModels
) => {
    if (selectAll === true && placeIds !== undefined) {
        throw createHttpError(
            'Use either placeIds or selectAll, not both.',
            422
        );
    }

    if (selectAll === true) {
        return findAllOwnerPlaces(ownerId, PlaceModel);
    }

    return findSelectedOwnerPlaces(ownerId, placeIds, PlaceModel);
};

// Adds the overall score, sorts from best to worst and sets the rank.
// Places with the same score share the same rank.
const buildComparison = (places, metricsByPlace) => {
    const highestValues = getHighestValues(
        places.map(place => metricsByPlace.get(String(place._id)))
    );

    const comparedPlaces = places.map(place => {
        const metrics = metricsByPlace.get(String(place._id));

        return {
            placeId: String(place._id),
            placeName: place.placeName,
            metrics: {
                ...metrics,
                overallPerformance: calculateOverallPerformance(
                    metrics,
                    highestValues
                )
            }
        };
    });

    comparedPlaces.sort(
        (first, second) =>
            second.metrics.overallPerformance -
            first.metrics.overallPerformance ||
            first.placeId.localeCompare(second.placeId)
    );

    return comparedPlaces.map(place => ({
        placeId: place.placeId,
        placeName: place.placeName,
        rank:
            1 +
            comparedPlaces.filter(
                other =>
                    other.metrics.overallPerformance >
                    place.metrics.overallPerformance
            ).length,
        metrics: place.metrics
    }));
};

const defaultDependencies = {
    getPlacesToCompare,
    getPlaceMetrics
};

// Compares the performance of places that belong to one owner.
const comparePlaces = async (
    { ownerId, placeIds, selectAll, range, now = new Date() },
    {
        getPlacesToCompare: findPlacesToCompare,
        getPlaceMetrics: findPlaceMetrics
    } = defaultDependencies
) => {
    // Cheap input check first, before any database work.
    const timeRange = getTimeRange(range, now);

    const places = await findPlacesToCompare({
        ownerId,
        placeIds,
        selectAll
    });

    const metricsByPlace = await findPlaceMetrics(
        places.map(place => place._id),
        timeRange
    );

    return {
        range,
        startDate: timeRange.startDate,
        endDate: timeRange.endDate,
        places: buildComparison(places, metricsByPlace)
    };
};

module.exports = {
    getPlacesToCompare,
    buildComparison,
    comparePlaces
};