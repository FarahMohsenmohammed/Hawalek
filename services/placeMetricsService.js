const Review = require('../models/Review');
const PlaceInteraction = require('../models/PlaceInteraction');
const { EVENT_TYPES } = require('../constants/placeInteractionEventTypes');

// Interactions that are added together as "button clicks".
const BUTTON_CLICK_EVENT_TYPES = [
    EVENT_TYPES.CALL_CLICK,
    EVENT_TYPES.DIRECTION_CLICK,
    EVENT_TYPES.SOCIAL_MEDIA_OPEN
];

const defaultModels = {
    Review,
    PlaceInteraction
};

const createEmptyMetrics = () => ({
    totalVisits: 0,
    pageViews: 0,
    returnVisits: 0,
    reviews: 0,
    buttonClicks: 0
});

const countReviewsPerPlace = (placeIds, { startDate, endDate }, ReviewModel) =>
    ReviewModel.aggregate([
        {
            $match: {
                place: { $in: placeIds },
                createdAt: { $gte: startDate, $lte: endDate }
            }
        },
        {
            $group: {
                _id: '$place',
                count: { $sum: 1 }
            }
        }
    ]);

const countInteractionsPerPlaceAndType = (
    placeIds,
    { startDate, endDate },
    PlaceInteractionModel
) =>
    PlaceInteractionModel.aggregate([
        {
            $match: {
                place: { $in: placeIds },
                createdAt: { $gte: startDate, $lte: endDate }
            }
        },
        {
            $group: {
                _id: { place: '$place', eventType: '$eventType' },
                count: { $sum: 1 }
            }
        }
    ]);

const addInteractionCount = (metrics, eventType, count) => {
    if (eventType === EVENT_TYPES.PAGE_VIEW) {
        metrics.pageViews += count;
    } else if (eventType === EVENT_TYPES.RETURN_VISIT) {
        metrics.returnVisits += count;
    } else if (BUTTON_CLICK_EVENT_TYPES.includes(eventType)) {
        metrics.buttonClicks += count;
    }
};

// ==========================================
// DATA SOURCES (one source per metric)
// ==========================================
// pageViews    -> PlaceInteraction, eventType = page_view
//                 (one per user per place, the first time the place is opened)
// returnVisits -> PlaceInteraction, eventType = return_visit
// totalVisits  -> pageViews + returnVisits (calculated, never stored)
// buttonClicks -> PlaceInteraction, call_click + direction_click
//                 + social_media_open
// reviews      -> Review, one document per review of the place
//
// Every query is grouped by place id, so the numbers of one place are never
// mixed with another place, even when both have the same owner.

// Returns a Map: placeId (string) -> metric counts inside the time range.
// Every requested place is in the Map, with zeros when it has no data.
const getPlaceMetrics = async (
    placeIds,
    timeRange,
    {
        Review: ReviewModel,
        PlaceInteraction: PlaceInteractionModel
    } = defaultModels
) => {
    const metricsByPlace = new Map(
        placeIds.map(placeId => [String(placeId), createEmptyMetrics()])
    );

    if (placeIds.length === 0) {
        return metricsByPlace;
    }

    const [reviewRows, interactionRows] = await Promise.all([
        countReviewsPerPlace(placeIds, timeRange, ReviewModel),
        countInteractionsPerPlaceAndType(
            placeIds,
            timeRange,
            PlaceInteractionModel
        )
    ]);

    reviewRows.forEach(row => {
        metricsByPlace.get(String(row._id)).reviews = row.count;
    });

    interactionRows.forEach(row => {
        addInteractionCount(
            metricsByPlace.get(String(row._id.place)),
            row._id.eventType,
            row.count
        );
    });

    // Total Visits is always Page Views + Return Visits.
    metricsByPlace.forEach(metrics => {
        metrics.totalVisits = metrics.pageViews + metrics.returnVisits;
    });

    return metricsByPlace;
};

module.exports = {
    getPlaceMetrics,
    createEmptyMetrics
};