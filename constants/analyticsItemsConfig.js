// Analytics items of the Business Owner Analytics dashboard.
// An admin chooses which of them each subscription plan unlocks.
const ANALYTICS_ITEMS = Object.freeze({
    PLACE_COMPARISON: 'place_comparison',
    KPIS: 'kpis',
    VISIT_TRENDS: 'visit_trends',
    USER_DISTRIBUTION: 'user_distribution',
    SENTIMENT: 'sentiment'
});

const ANALYTICS_ITEM_VALUES = Object.freeze(Object.values(ANALYTICS_ITEMS));

// Shown to the admin when a plan is configured, and in access error messages.
const ANALYTICS_ITEM_DETAILS = Object.freeze([
    {
        key: ANALYTICS_ITEMS.PLACE_COMPARISON,
        label: 'Place Comparison',
        description: 'Compare the performance of several places.'
    },
    {
        key: ANALYTICS_ITEMS.KPIS,
        label: 'Place KPIs',
        description: 'Visits, page views, return visits, reviews, button clicks and performance score.'
    },
    {
        key: ANALYTICS_ITEMS.VISIT_TRENDS,
        label: 'Visit Trends',
        description: 'Hourly visits and weekly growth.'
    },
    {
        key: ANALYTICS_ITEMS.USER_DISTRIBUTION,
        label: 'User Distribution',
        description: 'Users by city, and locals vs visitors.'
    },
    {
        key: ANALYTICS_ITEMS.SENTIMENT,
        label: 'Review Sentiment',
        description: 'Positive, neutral and negative reviews over time.'
    }
]);

const ANALYTICS_ITEM_LABELS = Object.freeze(
    Object.fromEntries(
        ANALYTICS_ITEM_DETAILS.map(({ key, label }) => [key, label])
    )
);

// Items that describe ONE place. They are returned together by the place
// overview and exported to Excel/CSV, in this order.
const PLACE_ANALYTICS_SECTIONS = Object.freeze([
    ANALYTICS_ITEMS.KPIS,
    ANALYTICS_ITEMS.VISIT_TRENDS,
    ANALYTICS_ITEMS.USER_DISTRIBUTION,
    ANALYTICS_ITEMS.SENTIMENT
]);

module.exports = {
    ANALYTICS_ITEMS,
    ANALYTICS_ITEM_VALUES,
    ANALYTICS_ITEM_DETAILS,
    ANALYTICS_ITEM_LABELS,
    PLACE_ANALYTICS_SECTIONS
};
