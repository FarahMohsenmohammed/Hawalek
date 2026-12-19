const {
    SECTIONS_BY_SUBSCRIPTION_STATUS
} = require('../constants/analyticsExportConfig');

// Analytics items the owner may export for a place, based on its subscription.
// A subscription that is not active, or that has expired, unlocks nothing.
const getUnlockedAnalyticsSections = (place, now = new Date()) => {
    const expiresAt = place.subscriptionExpiresAt
        ? new Date(place.subscriptionExpiresAt)
        : null;

    if (expiresAt === null || expiresAt <= now) {
        return [];
    }

    return Object.hasOwn(SECTIONS_BY_SUBSCRIPTION_STATUS, place.subscriptionStatus)
        ? SECTIONS_BY_SUBSCRIPTION_STATUS[place.subscriptionStatus]
        : [];
};

module.exports = getUnlockedAnalyticsSections;
