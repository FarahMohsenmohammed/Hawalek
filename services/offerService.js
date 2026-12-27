const mongoose = require('mongoose');

const Offer = require('../models/Offer');
const Place = require('../models/Place');
const User = require('../models/User');
const Notification = require('../models/Notification');
const createHttpError = require('../utils/createHttpError');
const { sendPushNotification } = require('./notificationService');
const { assertOwnerCanUseOffers } = require('./offerEligibilityService');
const {
    OFFER,
    DISCOUNT_TYPES,
    OFFER_STATUSES
} = require('../constants/offerConfig');

// Explorers are notified in batches of this size.
const NOTIFY_BATCH_SIZE = 200;

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const parseDate = (value) => {
    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? null : date;
};

// ==========================================
// VALIDATION
// ==========================================

// Cleans and validates the data sent by the owner. owner and status are never
// taken from the request.
const buildOfferData = (body = {}, now = new Date()) => {
    const title = typeof body.title === 'string' ? body.title.trim() : '';

    if (!title) {
        throw createHttpError('Offer title is required.', 422);
    }

    if (title.length > OFFER.maxTitleLength) {
        throw createHttpError(
            `Offer title must be at most ${OFFER.maxTitleLength} characters.`,
            422
        );
    }

    const description =
        typeof body.description === 'string' ? body.description.trim() : '';

    if (description.length > OFFER.maxDescriptionLength) {
        throw createHttpError(
            `Offer description must be at most ${OFFER.maxDescriptionLength} characters.`,
            422
        );
    }

    if (!Object.values(DISCOUNT_TYPES).includes(body.discountType)) {
        throw createHttpError(
            `discountType must be one of: ${Object.values(DISCOUNT_TYPES).join(', ')}.`,
            422
        );
    }

    const discountValue = Number(body.discountValue);

    if (
        body.discountValue === null ||
        body.discountValue === '' ||
        !Number.isFinite(discountValue) ||
        discountValue <= 0
    ) {
        throw createHttpError('discountValue must be a positive number.', 422);
    }

    if (
        body.discountType === DISCOUNT_TYPES.PERCENTAGE &&
        discountValue > 100
    ) {
        throw createHttpError('A percentage discount cannot be more than 100.', 422);
    }

    const startDate =
        body.startDate === undefined ? now : parseDate(body.startDate);

    if (!startDate) {
        throw createHttpError('startDate is not a valid date.', 422);
    }

    const endDate = parseDate(body.endDate);

    if (!endDate) {
        throw createHttpError('endDate is required and must be a valid date.', 422);
    }

    if (endDate <= startDate) {
        throw createHttpError('endDate must be after startDate.', 422);
    }

    if (endDate <= now) {
        throw createHttpError('endDate must be in the future.', 422);
    }

    return {
        title,
        description,
        discountType: body.discountType,
        discountValue,
        startDate,
        endDate
    };
};

// ==========================================
// CREATE
// ==========================================

// Creates a draft offer. It is not visible to explorers until it is published.
const createOffer = async (ownerId, body = {}) => {
    // Subscription, plan and ownership are checked before anything is saved.
    const { place } = await assertOwnerCanUseOffers(ownerId, body.placeId);

    const data = buildOfferData(body);

    return Offer.create({
        ...data,
        place: place._id,
        owner: ownerId,
        status: OFFER_STATUSES.DRAFT
    });
};

// ==========================================
// NOTIFY EXPLORERS
// ==========================================

const discountText = (offer) =>
    offer.discountType === DISCOUNT_TYPES.PERCENTAGE
        ? `${offer.discountValue}% off`
        : `${offer.discountValue} off`;

// Saves an in-app notification for every active explorer and sends a push to
// the ones with a token. Explorers are read in batches, so a large number of
// users never has to be loaded at once. Returns how many notifications were
// saved. A failure here never undoes the publishing.
const notifyExplorers = async (offer, place) => {
    const title = `New offer at ${place.placeName}`;
    const body = `${offer.title} - ${discountText(offer)}`;

    const cursor = User.find({ role: 'explorer', status: 'active' })
        .select('fcmToken')
        .lean()
        .cursor({ batchSize: NOTIFY_BATCH_SIZE });

    let saved = 0;
    let batch = [];

    const sendBatch = async (explorers) => {
        try {
            const created = await Notification.insertMany(
                explorers.map(explorer => ({
                    user: explorer._id,
                    sender: offer.owner,
                    title,
                    body,
                    type: 'offer',
                    offer: offer._id,
                    place: place._id
                })),
                // Without throwOnValidationError, notifications that fail
                // validation are skipped silently and the count stays 0.
                { ordered: false, throwOnValidationError: true }
            );

            saved += created.length;
        } catch (error) {
            console.error('[Offer] Could not save notifications:', error.message);
            return;
        }

        await Promise.allSettled(
            explorers
                .filter(explorer => explorer.fcmToken)
                .map(explorer =>
                    sendPushNotification({
                        fcmToken: explorer.fcmToken,
                        title,
                        body,
                        data: {
                            type: 'offer',
                            offerId: offer._id.toString(),
                            placeId: place._id.toString()
                        }
                    })
                )
        );
    };

    try {
        for await (const explorer of cursor) {
            batch.push(explorer);

            if (batch.length >= NOTIFY_BATCH_SIZE) {
                await sendBatch(batch);
                batch = [];
            }
        }

        if (batch.length > 0) {
            await sendBatch(batch);
        }
    } catch (error) {
        console.error('[Offer] Could not read explorers:', error.message);
    }

    return saved;
};

// ==========================================
// PUBLISH
// ==========================================

// Publishes a draft offer of the owner and notifies the explorers.
const publishOffer = async (ownerId, offerId) => {
    if (!isValidId(offerId)) {
        throw createHttpError('Invalid offer id.', 400);
    }

    const offer = await Offer.findOne({ _id: offerId, owner: ownerId });

    if (!offer) {
        throw createHttpError('Offer not found.', 404);
    }

    if (offer.status === OFFER_STATUSES.PUBLISHED) {
        throw createHttpError('Offer is already published.', 409);
    }

    const now = new Date();

    if (offer.endDate <= now) {
        throw createHttpError('This offer has already ended.', 422);
    }

    // The subscription and the plan are checked again at publish time, because
    // the admin may have changed the plan after the offer was created.
    const { place } = await assertOwnerCanUseOffers(ownerId, offer.place, now);

    // Only one request can move the offer from draft to published, so the
    // explorers are never notified twice.
    const published = await Offer.findOneAndUpdate(
        { _id: offer._id, owner: ownerId, status: OFFER_STATUSES.DRAFT },
        { $set: { status: OFFER_STATUSES.PUBLISHED, publishedAt: now } },
        { new: true }
    );

    if (!published) {
        throw createHttpError('Offer is already published.', 409);
    }

    const notificationsSent = await notifyExplorers(published, place);

    published.notificationsSent = notificationsSent;
    await published.save();

    return published;
};

// ==========================================
// READ
// ==========================================

const getOwnerOffers = (ownerId, { placeId, status } = {}) => {
    const filter = { owner: ownerId };

    if (placeId && isValidId(placeId)) {
        filter.place = placeId;
    }

    if (Object.values(OFFER_STATUSES).includes(status)) {
        filter.status = status;
    }

    return Offer.find(filter)
        .populate('place', 'placeName')
        .sort({ createdAt: -1, _id: -1 })
        .lean();
};

// Published offers that are running now, for places that are still active.
const getActiveOffersOfPlace = async (placeId, now = new Date()) => {
    if (!isValidId(placeId)) {
        throw createHttpError('Invalid place id.', 400);
    }

    const place = await Place.findOne({
        _id: placeId,
        approvalStatus: 'approved',
        subscriptionStatus: 'active',
        subscriptionExpiresAt: { $gt: now }
    }).select('_id');

    if (!place) {
        throw createHttpError('Place not found.', 404);
    }

    return Offer.find({
        place: place._id,
        status: OFFER_STATUSES.PUBLISHED,
        startDate: { $lte: now },
        endDate: { $gt: now }
    })
        .sort({ publishedAt: -1, _id: -1 })
        .select('-owner')
        .lean();
};

// One offer: explorers see it only while it is published and running; the
// owner of the offer can always see it.
const getOfferById = async (offerId, viewerId, now = new Date()) => {
    if (!isValidId(offerId)) {
        throw createHttpError('Invalid offer id.', 400);
    }
    const offer = await Offer.findById(offerId)
    .populate('place', 'placeName address approvalStatus subscriptionStatus subscriptionExpiresAt')
    .lean();

if (!offer) {
    throw createHttpError('Offer not found.', 404);
}

const { place } = offer;
const isOwner = String(offer.owner) === String(viewerId);
const isVisible =
    offer.status === OFFER_STATUSES.PUBLISHED &&
    offer.endDate > now &&
    place?.approvalStatus === 'approved' &&
    place.subscriptionStatus === 'active' &&
    place.subscriptionExpiresAt > now;

if (!isOwner && !isVisible) {
    throw createHttpError('Offer not found.', 404);
}

if (place) {
    delete place.approvalStatus;
    delete place.subscriptionStatus;
    delete place.subscriptionExpiresAt;
}

return offer;
};

module.exports = {
    createOffer,
    publishOffer,
    getOwnerOffers,
    getActiveOffersOfPlace,
    getOfferById
};
