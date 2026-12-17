const Place = require('../models/Place');
const PlaceInteraction = require('../models/PlaceInteraction');
const createHttpError = require('../utils/createHttpError');
const isObjectIdString = require('../utils/isObjectIdString');
const resolveTimeRange = require('../utils/resolveTimeRange');
const { EVENT_TYPES } = require('../constants/placeInteractionEventTypes');

const EGYPT_TIME_ZONE = 'Africa/Cairo';
const HOURS_IN_DAY = 24;
const WEEK_IN_MILLISECONDS = 7 * 24 * 60 * 60 * 1000;

// A visit is a first visit (page_view) or a later one (return_visit).
const VISIT_EVENT_TYPES = [EVENT_TYPES.PAGE_VIEW, EVENT_TYPES.RETURN_VISIT];

const defaultModels = {
    Place,
    PlaceInteraction
};

// ==========================================
// DATA SOURCE
// ==========================================
// Visits come from PlaceInteraction (page_view + return_visit).
// The visit time is its createdAt, saved in UTC and converted to Egypt time
// by MongoDB. Every query is grouped by place id, so the numbers of one place
// are never mixed with another place, even when both have the same owner.

// Visits per hour of the day (0-23, Egypt time) for each place.
// Rows look like: { _id: { place, hour }, count }
const countHourlyVisitsPerPlace = (
    placeIds,
    { startDate, endDate },
    PlaceInteractionModel
) =>
    PlaceInteractionModel.aggregate([
        {
            $match: {
                place: { $in: placeIds },
                eventType: { $in: VISIT_EVENT_TYPES },
                createdAt: { $gte: startDate, $lte: endDate }
            }
        },
        {
            $group: {
                _id: {
                    place: '$place',
                    hour: {
                        $hour: {
                            date: '$createdAt',
                            timezone: EGYPT_TIME_ZONE
                        }
                    }
                },
                count: { $sum: 1 }
            }
        }
    ]);

// Visits of the current 7 days and of the 7 days before them, per place.
// A visit exactly at the start of the current period belongs to the current
// period only. Rows look like:
// { _id: place, currentWeekVisits, previousWeekVisits }
const countWeeklyVisitsPerPlace = (
    placeIds,
    { currentPeriod, previousPeriod },
    PlaceInteractionModel
) =>
    PlaceInteractionModel.aggregate([
        {
            $match: {
                place: { $in: placeIds },
                eventType: { $in: VISIT_EVENT_TYPES },
                createdAt: {
                    $gte: previousPeriod.startDate,
                    $lte: currentPeriod.endDate
                }
            }
        },
        {
            $group: {
                _id: '$place',
                currentWeekVisits: {
                    $sum: {
                        $cond: [
                            { $gte: ['$createdAt', currentPeriod.startDate] },
                            1,
                            0
                        ]
                    }
                },
                previousWeekVisits: {
                    $sum: {
                        $cond: [
                            { $lt: ['$createdAt', currentPeriod.startDate] },
                            1,
                            0
                        ]
                    }
                }
            }
        }
    ]);

// The most recent 7 days and the 7 days right before them.
const getWeeklyPeriods = (now) => {
    const currentStart = new Date(now.getTime() - WEEK_IN_MILLISECONDS);
    const previousStart = new Date(now.getTime() - 2 * WEEK_IN_MILLISECONDS);

    return {
        currentPeriod: { startDate: currentStart, endDate: now },
        previousPeriod: { startDate: previousStart, endDate: currentStart }
    };
};

// Percentage change between the two weeks, with one decimal.
// When the previous week has no visits the percentage cannot be calculated:
//   no visits in both weeks  -> 0
//   visits only this week    -> 100
const calculateGrowthPercentage = (currentWeekVisits, previousWeekVisits) => {
    if (previousWeekVisits === 0) {
        return currentWeekVisits === 0 ? 0 : 100;
    }

    const change =
        ((currentWeekVisits - previousWeekVisits) / previousWeekVisits) * 100;

    return Math.round(change * 10) / 10;
};

// Always returns the 24 hours, with 0 for hours without visits.
const buildHourlyVisits = (visitsByHour) =>
    Array.from({ length: HOURS_IN_DAY }, (_, hour) => ({
        hour,
        visits: visitsByHour.get(hour) ?? 0
    }));

const groupHourlyRowsByPlace = (hourlyRows) => {
    const hoursByPlace = new Map();

    hourlyRows.forEach(({ _id, count }) => {
        const placeKey = String(_id.place);

        if (!hoursByPlace.has(placeKey)) {
            hoursByPlace.set(placeKey, new Map());
        }

        hoursByPlace.get(placeKey).set(_id.hour, count);
    });

    return hoursByPlace;
};

const buildPlacesVisitTrends = (places, hourlyRows, weeklyRows) => {
    const hoursByPlace = groupHourlyRowsByPlace(hourlyRows);
    const weeksByPlace = new Map(
        weeklyRows.map(row => [String(row._id), row])
    );

    return places.map(place => {
        const placeKey = String(place._id);
        const week = weeksByPlace.get(placeKey);
        const currentWeekVisits = week?.currentWeekVisits ?? 0;
        const previousWeekVisits = week?.previousWeekVisits ?? 0;

        return {
            placeId: placeKey,
            placeName: place.placeName,
            hourlyVisits: buildHourlyVisits(
                hoursByPlace.get(placeKey) ?? new Map()
            ),
            weeklyGrowth: {
                currentWeekVisits,
                previousWeekVisits,
                growthPercentage: calculateGrowthPercentage(
                    currentWeekVisits,
                    previousWeekVisits
                )
            }
        };
    });
};

// The owner's places, or only the selected one. A place that does not exist
// and a place of another owner give the same answer, so ids of other owners'
// places cannot be discovered.
const findPlaces = async (ownerId, placeId, PlaceModel) => {
    const filter = { owner: ownerId };

    if (placeId !== undefined) {
        filter._id = placeId.toLowerCase();
    }

    const places = await PlaceModel.find(filter)
        .select('_id placeName')
        .sort({ placeName: 1, _id: 1 })
        .lean();

    if (placeId !== undefined && places.length === 0) {
        throw createHttpError(
            'This place does not belong to your account.',
            403
        );
    }

    return places;
};

// Hourly visits and weekly growth for the places of one owner.
// range (optional) limits the hourly visits to the last 7, 30 or 90 days.
// No range means all time. Weekly growth always compares the most recent
// 7 days with the 7 days before them.
// placeId (optional) returns only that place. It must belong to the owner.
const getOwnerPlacesVisitTrends = async (
    { ownerId, placeId, range, now = new Date() },
    { Place: PlaceModel, PlaceInteraction: PlaceInteractionModel } = defaultModels
) => {
    // Cheap input checks first, before any database work.
    const timeRange = resolveTimeRange(range, now);

    if (placeId !== undefined && !isObjectIdString(placeId)) {
        throw createHttpError('placeId must be a valid place id.', 422);
    }

    const weeklyPeriods = getWeeklyPeriods(now);
    const places = await findPlaces(ownerId, placeId, PlaceModel);

    let hourlyRows = [];
    let weeklyRows = [];

    if (places.length > 0) {
        const placeIds = places.map(place => place._id);

        [hourlyRows, weeklyRows] = await Promise.all([
            countHourlyVisitsPerPlace(
                placeIds,
                timeRange,
                PlaceInteractionModel
            ),
            countWeeklyVisitsPerPlace(
                placeIds,
                weeklyPeriods,
                PlaceInteractionModel
            )
        ]);
    }

    return {
        timeZone: EGYPT_TIME_ZONE,
        range: range === undefined ? 'all_time' : range,
        hourlyPeriod: {
            startDate: range === undefined ? null : timeRange.startDate,
            endDate: timeRange.endDate
        },
        weeklyPeriods,
        places: buildPlacesVisitTrends(places, hourlyRows, weeklyRows)
    };
};

module.exports = {
    getOwnerPlacesVisitTrends
};
