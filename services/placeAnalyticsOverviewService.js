const Place = require('../models/Place');
const createHttpError = require('../utils/createHttpError');
const parseAnalyticsFiltersQuery = require('../utils/parseAnalyticsFiltersQuery');
const {
    getActiveSubscriptionPlan,
    getUnlockedAnalyticsItems
} = require('../utils/getUnlockedAnalyticsItems');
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
    ANALYTICS_ITEMS,
    PLACE_ANALYTICS_SECTIONS
} = require('../constants/analyticsItemsConfig');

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
        .select(
            'placeName subscriptionStatus subscriptionExpiresAt subscriptionPlan'
        )
        .populate('subscriptionPlan', 'analyticsItems')
        .lean();

    if (!place) {
        throw createHttpError(
            'This place does not belong to your account.',
            403
        );
    }

    return place;
};

// The analytics services answer for a list of places. Only the entry of the
// selected place is kept, so no other place can end up in the result.
const pickSelectedPlace = (result, placeId) => {
    const selected = result.places.find(item => item.placeId === placeId);

    if (!selected) {
        throw createHttpError('Analytics of this place are not available.', 500);
    }

    return selected;
};

// One function per analytics item. Each returns the data of ONE place in a
// flat shape that the dashboard can use directly.
const createCollectors = ({ ownerId, options, now }, dependencies) => {
    const { placeId, range } = options;

    return {
        [ANALYTICS_ITEMS.KPIS]: async () => {
            const result = await dependencies.getOwnerPlacesKpis({
                ownerId,
                placeId,
                range,
                now
            });

            return {
                range: result.range,
                startDate: result.startDate,
                endDate: result.endDate,
                kpis: pickSelectedPlace(result, placeId).kpis
            };
        },

        [ANALYTICS_ITEMS.VISIT_TRENDS]: async () => {
            const result = await dependencies.getOwnerPlacesVisitTrends({
                ownerId,
                placeId,
                range,
                now
            });
            const selected = pickSelectedPlace(result, placeId);

            return {
                timeZone: result.timeZone,
                range: result.range,
                hourlyPeriod: result.hourlyPeriod,
                weeklyPeriods: result.weeklyPeriods,
                hourlyVisits: selected.hourlyVisits,
                weeklyGrowth: selected.weeklyGrowth
            };
        },

        [ANALYTICS_ITEMS.USER_DISTRIBUTION]: async () => {
            const result = await dependencies.getOwnerPlacesUserDistribution({
                ownerId,
                placeId
            });
            const {
                placeId: selectedPlaceId, // eslint-disable-line no-unused-vars
                placeName, // eslint-disable-line no-unused-vars
                ...distribution
            } = pickSelectedPlace(result, placeId);

            return distribution;
        },

        [ANALYTICS_ITEMS.SENTIMENT]: () =>
            dependencies.getPlaceSentimentAnalytics({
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
    };
};

// Analytics of ONE place of the owner, with ONLY the items unlocked by the
// subscription plan of the place. Locked items are not in the result at all.
//
// options: already validated (see parseAnalyticsFiltersQuery).
// 403 when the place is not the owner's, or has no active subscription plan.
// An active plan that unlocks nothing gives an empty analytics object.
const buildPlaceAnalyticsOverview = async (
    { ownerId, options, now = new Date() },
    dependencies = defaultDependencies
) => {
    const place = await findOwnedPlace(ownerId, options.placeId, dependencies.Place);

    if (!getActiveSubscriptionPlan(place, now)) {
        throw createHttpError(
            'This place has no active subscription plan.',
            403
        );
    }

    const unlockedItems = getUnlockedAnalyticsItems(place, now);
    const collectors = createCollectors({ ownerId, options, now }, dependencies);

    // All items use the same "now", so their periods match.
    const sections = PLACE_ANALYTICS_SECTIONS.filter(item =>
        unlockedItems.includes(item)
    );
    const entries = await Promise.all(
        sections.map(async item => [item, await collectors[item]()])
    );

    return {
        place: { id: options.placeId, name: place.placeName },
        filters: {
            range: options.range ?? 'all_time',
            sentiment: options.sentiment,
            sentimentRange: options.sentimentRange,
            grouping: options.grouping,
            mode: options.mode
        },
        unlockedItems,
        analytics: Object.fromEntries(entries)
    };
};

const getPlaceAnalyticsOverview = ({ ownerId, query, now }, dependencies) =>
    buildPlaceAnalyticsOverview(
        { ownerId, options: parseAnalyticsFiltersQuery(query), now },
        dependencies
    );

module.exports = {
    getPlaceAnalyticsOverview,
    buildPlaceAnalyticsOverview
};
