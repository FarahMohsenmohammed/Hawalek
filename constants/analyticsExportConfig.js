const {
    COMPARISON_TIME_RANGES
} = require('./placeComparisonConfig');

const EXPORT_FORMATS = Object.freeze({
    XLSX: 'xlsx',
    CSV: 'csv'
});

const EXPORT_FORMAT_DETAILS = Object.freeze({
    [EXPORT_FORMATS.XLSX]: {
        extension: 'xlsx',
        contentType:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    },
    [EXPORT_FORMATS.CSV]: {
        extension: 'csv',
        contentType: 'text/csv; charset=utf-8'
    }
});

// Analytics items of the Business Owner Analytics dashboard that can be exported.
const ANALYTICS_SECTIONS = Object.freeze({
    KPIS: 'kpis',
    VISIT_TRENDS: 'visit_trends',
    USER_DISTRIBUTION: 'user_distribution',
    SENTIMENT: 'sentiment'
});

// Analytics items unlocked by the subscription of a place.
// The project has no plan tiers yet (a place only has a subscription status
// and an expiry date), so an active subscription unlocks every item.
// When plan tiers are added, this is the ONLY place that decides what each
// plan can export.
const SECTIONS_BY_SUBSCRIPTION_STATUS = Object.freeze({
    active: Object.values(ANALYTICS_SECTIONS)
});

// Time ranges of the KPIs and of the visit trends (same as the dashboard).
const EXPORT_TIME_RANGES = Object.freeze(Object.keys(COMPARISON_TIME_RANGES));

module.exports = {
    EXPORT_FORMATS,
    EXPORT_FORMAT_DETAILS,
    ANALYTICS_SECTIONS,
    SECTIONS_BY_SUBSCRIPTION_STATUS,
    EXPORT_TIME_RANGES
};
