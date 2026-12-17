const Place = require('../models/Place');
const createHttpError = require('../utils/createHttpError');
const isObjectIdString = require('../utils/isObjectIdString');
const resolveTimeRange = require('../utils/resolveTimeRange');
const { getPlaceMetrics } = require('./placeMetricsService');
const {
    getHighestValues,
    calculateOverallPerformance
} = require('./placePerformanceService');

const defaultDependencies = {
    Place,
    getPlaceMetrics
};

// Adds the performance score (0-100) to the KPIs of every place.
// Scores are measured against the owner's best place, so the same place gets
// the same score whether one place or all places are requested.
const buildPlacesKpis = (places, metricsByPlace) => {
    const highestValues = getHighestValues(
        places.map(place => metricsByPlace.get(String(place._id)))
    );

    return places.map(place => {
        const metrics = metricsByPlace.get(String(place._id));

        return {
            placeId: String(place._id),
            placeName: place.placeName,
            kpis: {
                ...metrics,
                performance: calculateOverallPerformance(
                    metrics,
                    highestValues
                )
            }
        };
    });
};

// KPIs of the places of one owner:
// totalVisits, pageViews, returnVisits, reviews, buttonClicks, performance.
// placeId (optional) returns only that place and it must belong to the owner.
// range (optional) limits the numbers to the last 7, 30 or 90 days.
const getOwnerPlacesKpis = async (
    { ownerId, placeId, range, now = new Date() },
    {
        Place: PlaceModel,
        getPlaceMetrics: findPlaceMetrics
    } = defaultDependencies
) => {
    // Cheap input checks first, before any database work.
    const timeRange = resolveTimeRange(range, now);

    if (placeId !== undefined && !isObjectIdString(placeId)) {
        throw createHttpError('placeId must be a valid place id.', 422);
    }

    const selectedPlaceId =
        placeId === undefined ? undefined : placeId.toLowerCase();

    const ownerPlaces = await PlaceModel.find({ owner: ownerId })
        .select('_id placeName')
        .sort({ placeName: 1, _id: 1 })
        .lean();

    // A place that does not exist and a place of another owner give the same
    // answer, so ids of other owners' places cannot be discovered.
    if (
        selectedPlaceId !== undefined &&
        !ownerPlaces.some(place => String(place._id) === selectedPlaceId)
    ) {
        throw createHttpError(
            'This place does not belong to your account.',
            403
        );
    }

    const metricsByPlace = await findPlaceMetrics(
        ownerPlaces.map(place => place._id),
        timeRange
    );

    const places = buildPlacesKpis(ownerPlaces, metricsByPlace).filter(
        place =>
            selectedPlaceId === undefined || place.placeId === selectedPlaceId
    );

    return {
        range: range === undefined ? 'all_time' : range,
        startDate: range === undefined ? null : timeRange.startDate,
        endDate: timeRange.endDate,
        places
    };
};

module.exports = {
    getOwnerPlacesKpis
};
