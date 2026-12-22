// Rules of the offers & discounts feature.
const OFFER = Object.freeze({
    maxTitleLength: 100,
    maxDescriptionLength: 500
});

const DISCOUNT_TYPES = Object.freeze({
    PERCENTAGE: 'percentage',
    FIXED: 'fixed'
});

const OFFER_STATUSES = Object.freeze({
    DRAFT: 'draft',
    PUBLISHED: 'published'
});

// Names of the plan features that the admin can switch on or off in a
// subscription plan. Add new features here (and in the SubscriptionPlan model).
const PLAN_FEATURES = Object.freeze({
    OFFERS_AND_DISCOUNTS: 'offersAndDiscounts'
});

module.exports = {
    OFFER,
    DISCOUNT_TYPES,
    OFFER_STATUSES,
    PLAN_FEATURES
};
