const {
    ANALYTICS_ITEM_VALUES
} = require('../constants/analyticsItemsConfig');

// The plan of a place counts only while the subscription of the place is
// active and has not expired. place.subscriptionPlan must be loaded with
// populate; a plain id has no analyticsItems, so it unlocks nothing.
// Returns the plan, or null when there is no active plan.
const getActiveSubscriptionPlan = (place, now = new Date()) => {
    const expiresAt = place.subscriptionExpiresAt
        ? new Date(place.subscriptionExpiresAt)
        : null;

    const isSubscriptionActive =
        place.subscriptionStatus === 'active' &&
        expiresAt !== null &&
        expiresAt > now;

    const plan = place.subscriptionPlan;

    if (!isSubscriptionActive || !plan || !Array.isArray(plan.analyticsItems)) {
        return null;
    }

    return plan;
};

// Analytics items unlocked for a place, read from the plan as it is now.
// Items that do not exist in the code (for example removed later) are ignored.
const getUnlockedAnalyticsItems = (place, now = new Date()) => {
    const plan = getActiveSubscriptionPlan(place, now);

    if (!plan) {
        return [];
    }

    return ANALYTICS_ITEM_VALUES.filter(item => plan.analyticsItems.includes(item));
};

module.exports = {
    getActiveSubscriptionPlan,
    getUnlockedAnalyticsItems
};
