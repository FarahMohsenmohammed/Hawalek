const mongoose = require('mongoose');

const Place = require('../models/Place');
const createHttpError = require('../utils/createHttpError');
const { PLAN_FEATURES } = require('../constants/offerConfig');

// Checks, on the backend, that an owner may use the offers feature for a place.
// It is used on every create and publish, so the permission can never depend on
// what the frontend shows.
//
// The owner must:
//   1. own the place,
//   2. have an approved place with an active, not expired subscription,
//   3. be on a plan that the admin configured with offersAndDiscounts = true
//      (an inactive plan, or no plan at all, gives nothing).
//
// Returns { place, plan }. Throws an http error otherwise.
const assertOwnerCanUseOffers = async (ownerId, placeId, now = new Date()) => {
    if (!mongoose.Types.ObjectId.isValid(placeId)) {
        throw createHttpError('Invalid place id.', 400);
    }

    // A place of another owner looks the same as a place that does not exist.
    const place = await Place.findOne({ _id: placeId, owner: ownerId })
        .populate('subscriptionPlan');

    if (!place) {
        throw createHttpError('Place not found.', 404);
    }

    if (place.approvalStatus !== 'approved') {
        throw createHttpError('Your place is not approved yet.', 403);
    }

    const expiresAt = place.subscriptionExpiresAt
        ? new Date(place.subscriptionExpiresAt)
        : null;

    if (
        place.subscriptionStatus !== 'active' ||
        expiresAt === null ||
        expiresAt <= now
    ) {
        throw createHttpError(
            'Your subscription is not active. Renew it to use offers and discounts.',
            403
        );
    }

    const plan = place.subscriptionPlan;

    if (
        !plan ||
        !plan.isActive ||
        plan.features?.[PLAN_FEATURES.OFFERS_AND_DISCOUNTS] !== true
    ) {
        throw createHttpError(
            'Your subscription plan does not include offers and discounts.',
            403
        );
    }

    return { place, plan };
};

module.exports = {
    assertOwnerCanUseOffers
};
