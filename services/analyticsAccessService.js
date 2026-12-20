const Place = require('../models/Place');
const {
    getUnlockedAnalyticsItems
} = require('../utils/getUnlockedAnalyticsItems');

const defaultModels = {
    Place
};

// The analytics items unlocked for EACH place of the owner.
// Returns a Map: placeId -> list of unlocked items.
//
// Plans and subscriptions are read from the database on every call, so a
// change made by the admin applies from the next request.
const getOwnerAnalyticsAccess = async (
    { ownerId, now = new Date() },
    { Place: PlaceModel } = defaultModels
) => {
    const places = await PlaceModel.find({ owner: ownerId })
        .select('subscriptionStatus subscriptionExpiresAt subscriptionPlan')
        .populate('subscriptionPlan', 'analyticsItems')
        .lean();

    return new Map(
        places.map(place => [
            String(place._id),
            getUnlockedAnalyticsItems(place, now)
        ])
    );
};

module.exports = {
    getOwnerAnalyticsAccess
};
