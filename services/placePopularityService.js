const Place = require('../models/Place');
const Review = require('../models/Review');
const PlaceInteraction = require('../models/PlaceInteraction');
const FavoritePlace = require('../models/FavoritePlace');
const createHttpError = require('../utils/createHttpError');
const { EVENT_TYPES } = require('../constants/placeInteractionEventTypes');
const { REVIEW_SENTIMENTS } = require('../constants/reviewSentiments');
const {
    POPULARITY_WINDOW_DAYS,
    POPULARITY_WEIGHTS,
    DEFAULT_POPULAR_PLACES_LIMIT,
    MAX_POPULAR_PLACES_LIMIT
} = require('../constants/placePopularityConfig');

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

const defaultModels = {
    Place,
    Review,
    PlaceInteraction,
    FavoritePlace
};

// ==========================================
// DATA SOURCES (one source per metric)
// ==========================================
// pageViews       -> PlaceInteraction, eventType = page_view
// returnVisits    -> PlaceInteraction, eventType = return_visit
// totalVisits     -> pageViews + returnVisits (calculated, never stored)
// positiveReviews -> Review with sentiment = positive (Sentiment Analysis).
//                    Neutral, Negative and not-yet-classified reviews are
//                    never counted.
// saves           -> FavoritePlace, all time. Used ONLY to break ties, it is
//                    never part of the Popularity Score.
// governorate     -> Place.governorate (entered by the owner, never
//                    derived from the city or the district)
//
// Visits and positive reviews are limited to the last 30 days. Every query is
// grouped by place id, so the numbers of one place are never mixed with
// another place.

// ==========================================
// SCORING (pure functions)
// ==========================================

const roundScore = (value) => Math.round(value * 100) / 100;

// Score out of 100 against the best value in the governorate.
// When nobody in the governorate has any value, the score is 0.
const normalizeScore = (value, highestValue) => {
    if (!(highestValue > 0)) {
        return 0;
    }

    return (value / highestValue) * 100;
};

const calculatePopularityScore = (visitsScore, positiveReviewsScore) =>
    visitsScore * POPULARITY_WEIGHTS.visits +
    positiveReviewsScore * POPULARITY_WEIGHTS.positiveReviews;

// Higher score first. Same score: more saves first. Still the same: place id,
// so the order never changes between two requests.
const comparePlaces = (a, b) => {
    if (b.popularityScore !== a.popularityScore) {
        return b.popularityScore - a.popularityScore;
    }

    if (b.metrics.saves !== a.metrics.saves) {
        return b.metrics.saves - a.metrics.saves;
    }

    if (a.placeId < b.placeId) return -1;
    if (a.placeId > b.placeId) return 1;
    return 0;
};

// Scores and ranks the places of ONE governorate.
// The best Total Visits and the best Positive Reviews are taken from these
// places only, so another governorate can never change the result.
//
// A place looks like:
// { placeId, placeName, category, district,
//   metrics: { pageViews, returnVisits, totalVisits, positiveReviews, saves } }
//
// The score is rounded to 2 decimals BEFORE ranking, so two places that show
// the same score in the response are treated as tied (and not separated by
// floating point noise).
const rankGovernoratePlaces = (places) => {
    const highestVisits = places.reduce(
        (highest, place) => Math.max(highest, place.metrics.totalVisits),
        0
    );
    const highestPositiveReviews = places.reduce(
        (highest, place) => Math.max(highest, place.metrics.positiveReviews),
        0
    );

    return places
        .map(place => {
            const visitsScore = normalizeScore(
                place.metrics.totalVisits,
                highestVisits
            );
            const positiveReviewsScore = normalizeScore(
                place.metrics.positiveReviews,
                highestPositiveReviews
            );

            return {
                ...place,
                popularityScore: roundScore(
                    calculatePopularityScore(
                        visitsScore,
                        positiveReviewsScore
                    )
                ),
                visitsScore: roundScore(visitsScore),
                positiveReviewsScore: roundScore(positiveReviewsScore)
            };
        })
        .sort(comparePlaces)
        .map((place, index) => ({
            rank: index + 1,
            placeId: place.placeId,
            placeName: place.placeName,
            category: place.category,
            district: place.district,
            popularityScore: place.popularityScore,
            visitsScore: place.visitsScore,
            positiveReviewsScore: place.positiveReviewsScore,
            metrics: place.metrics
        }));
};

// Groups places by governorate (Place.governorate). Names are compared
// without case and extra spaces, so "Cairo" and "cairo " are one governorate.
// Returns Map: key -> { governorate, places }
const groupPlacesByGovernorate = (places) => {
    const groups = new Map();

    for (const place of places) {
        const governorate = place.governorate;
        const key = governorate.trim().toLowerCase();

        if (!groups.has(key)) {
            groups.set(key, { governorate: governorate.trim(), places: [] });
        }

        groups.get(key).places.push(place);
    }

    return groups;
};

// ==========================================
// INPUT CHECKS
// ==========================================

const parseLimit = (limit) => {
    if (limit === undefined) {
        return DEFAULT_POPULAR_PLACES_LIMIT;
    }

    // Digits only: rejects "1e1", "-3", "2.5", arrays and objects.
    if (typeof limit !== 'string' || !/^\d+$/.test(limit)) {
        throw createHttpError(
            `limit must be a whole number between 1 and ${MAX_POPULAR_PLACES_LIMIT}.`,
            422
        );
    }

    const parsed = Number(limit);

    if (parsed < 1 || parsed > MAX_POPULAR_PLACES_LIMIT) {
        throw createHttpError(
            `limit must be a whole number between 1 and ${MAX_POPULAR_PLACES_LIMIT}.`,
            422
        );
    }

    return parsed;
};

const parseGovernorate = (governorate) => {
    if (governorate === undefined) {
        return undefined;
    }

    if (typeof governorate !== 'string' || governorate.trim() === '') {
        throw createHttpError('governorate must be a non-empty text.', 422);
    }

    return governorate.trim();
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ==========================================
// DATA RETRIEVAL
// ==========================================

// Builds the filter for "same governorate": no case, no extra spaces around.
const governorateFilter = (governorate) => ({
    $regex: `^\\s*${escapeRegex(governorate)}\\s*$`,
    $options: 'i'
});

// Places that Explorers can see: approved, active and not expired. These are
// the same rules as the public places list.
const findEligiblePlaces = (governorate, now, PlaceModel) => {
    const filter = {
        approvalStatus: 'approved',
        subscriptionStatus: 'active',
        subscriptionExpiresAt: { $gt: now }
    };

    if (governorate !== undefined) {
        filter.governorate = governorateFilter(governorate);
    }

    return PlaceModel.find(filter)
        .select('placeName category district governorate')
        .populate('category', 'name')
        .populate('district', 'name')
        .lean();
};

// Page views + return visits per place, inside the time range.
const countVisitsPerPlace = (
    placeIds,
    { startDate, endDate },
    PlaceInteractionModel
) =>
    PlaceInteractionModel.aggregate([
        {
            $match: {
                place: { $in: placeIds },
                eventType: {
                    $in: [EVENT_TYPES.PAGE_VIEW, EVENT_TYPES.RETURN_VISIT]
                },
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

// Positive reviews per place, inside the time range.
const countPositiveReviewsPerPlace = (
    placeIds,
    { startDate, endDate },
    ReviewModel
) =>
    ReviewModel.aggregate([
        {
            $match: {
                place: { $in: placeIds },
                sentiment: REVIEW_SENTIMENTS.POSITIVE,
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

// Times each place has been saved by Explorers (all time, tie-breaker only).
const countSavesPerPlace = (placeIds, FavoritePlaceModel) =>
    FavoritePlaceModel.aggregate([
        { $match: { place: { $in: placeIds } } },
        { $group: { _id: '$place', count: { $sum: 1 } } }
    ]);

// Returns a Map: placeId (string) -> metrics.
// Every requested place is in the Map, with zeros when it has no data.
const getPopularityMetrics = async (
    placeIds,
    timeRange,
    {
        Review: ReviewModel,
        PlaceInteraction: PlaceInteractionModel,
        FavoritePlace: FavoritePlaceModel
    }
) => {
    const metricsByPlace = new Map(
        placeIds.map(placeId => [
            String(placeId),
            {
                pageViews: 0,
                returnVisits: 0,
                totalVisits: 0,
                positiveReviews: 0,
                saves: 0
            }
        ])
    );

    if (placeIds.length === 0) {
        return metricsByPlace;
    }

    const [visitRows, reviewRows, saveRows] = await Promise.all([
        countVisitsPerPlace(placeIds, timeRange, PlaceInteractionModel),
        countPositiveReviewsPerPlace(placeIds, timeRange, ReviewModel),
        countSavesPerPlace(placeIds, FavoritePlaceModel)
    ]);

    visitRows.forEach(row => {
        const metrics = metricsByPlace.get(String(row._id.place));

        if (!metrics) return;

        if (row._id.eventType === EVENT_TYPES.PAGE_VIEW) {
            metrics.pageViews += row.count;
        } else if (row._id.eventType === EVENT_TYPES.RETURN_VISIT) {
            metrics.returnVisits += row.count;
        }
    });

    reviewRows.forEach(row => {
        const metrics = metricsByPlace.get(String(row._id));

        if (metrics) metrics.positiveReviews = row.count;
    });

    saveRows.forEach(row => {
        const metrics = metricsByPlace.get(String(row._id));

        if (metrics) metrics.saves = row.count;
    });

    // Total Visits is always Page Views + Return Visits.
    metricsByPlace.forEach(metrics => {
        metrics.totalVisits = metrics.pageViews + metrics.returnVisits;
    });

    return metricsByPlace;
};

// ==========================================
// MAIN SERVICE
// ==========================================

// Popular places of every governorate, or of one governorate.
//
// governorate (optional): name of the governorate (Place.governorate),
//                         not case sensitive. Without it, all governorates.
// limit (optional): places returned per governorate (default 10, max 50).
//                   Ranks always start from 1 and are not affected by it.
//
// Returns:
// { periodDays, startDate, endDate,
//   governorates: [{ governorate, totalPlaces, places: [ranked places] }] }
const getPopularPlaces = async (
    { governorate, limit, now = new Date() } = {},
    models = defaultModels
) => {
    // Cheap input checks first, before any database work.
    const selectedGovernorate = parseGovernorate(governorate);
    const placesPerGovernorate = parseLimit(limit);

    const timeRange = {
        startDate: new Date(
            now.getTime() - POPULARITY_WINDOW_DAYS * MILLISECONDS_PER_DAY
        ),
        endDate: now
    };

    if (selectedGovernorate !== undefined) {
        const governorateExists = await models.Place.exists({
            governorate: governorateFilter(selectedGovernorate)
        });

        if (!governorateExists) {
            throw createHttpError('Governorate not found.', 404);
        }
    }

    const places = await findEligiblePlaces(
        selectedGovernorate,
        now,
        models.Place
    );

    // Places created before the governorate field existed have no governorate
    // yet, so they cannot be grouped. They are skipped until they are updated.
    const placesWithGovernorate = places.filter(
        place =>
            typeof place.governorate === 'string' &&
            place.governorate.trim() !== ''
    );

    const metricsByPlace = await getPopularityMetrics(
        placesWithGovernorate.map(place => place._id),
        timeRange,
        models
    );

    const groups = groupPlacesByGovernorate(
        placesWithGovernorate.map(place => ({
            placeId: String(place._id),
            placeName: place.placeName,
            governorate: place.governorate,
            category: place.category
                ? { id: String(place.category._id), name: place.category.name }
                : null,
            district: place.district
                ? {
                    id: String(place.district._id),
                    name: place.district.name
                }
                : null,
            metrics: metricsByPlace.get(String(place._id))
        }))
    );

    const governorates = [...groups.values()]
        .map(group => ({
            governorate: group.governorate,
            totalPlaces: group.places.length,
            places: rankGovernoratePlaces(group.places).slice(
                0,
                placesPerGovernorate
            )
        }))
        .sort((a, b) => a.governorate.localeCompare(b.governorate));

    return {
        periodDays: POPULARITY_WINDOW_DAYS,
        startDate: timeRange.startDate,
        endDate: timeRange.endDate,
        governorates
    };
};

module.exports = {
    getPopularPlaces,
    rankGovernoratePlaces,
    groupPlacesByGovernorate,
    normalizeScore,
    calculatePopularityScore
};
