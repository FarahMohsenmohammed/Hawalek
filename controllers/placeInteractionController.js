const Place = require('../models/Place');
const isObjectIdString = require('../utils/isObjectIdString');
const {
    CLIENT_EVENT_TYPES
} = require('../constants/placeInteractionEventTypes');
const {
    trackPlaceInteraction
} = require('../services/placeInteractionService');

const createPlaceInteraction = async (req, res, next) => {
    try {
        const { placeId } = req.params;
        const eventType = req.body?.eventType;

        // Validate Place ID.
        if (!isObjectIdString(placeId)) {
            const error = new Error('Invalid place ID.');
            error.statusCode = 400;
            throw error;
        }

        // Only allow supported client-side interaction types.
        if (!CLIENT_EVENT_TYPES.includes(eventType)) {
            const error = new Error('Invalid interaction event type.');
            error.statusCode = 400;
            throw error;
        }

        // Only track interactions for publicly available Places.
        const place = await Place.findOne({
            _id: placeId,
            approvalStatus: 'approved',
            subscriptionStatus: 'active',
            subscriptionExpiresAt: { $gt: new Date() }
        }).select('_id');

        if (!place) {
            const error = new Error('Place not found or unavailable.');
            error.statusCode = 404;
            throw error;
        }

        await trackPlaceInteraction({
            userId: req.userId,
            placeId: place._id,
            eventType
        });

        return res.status(201).json({
            message: 'Place interaction tracked successfully.'
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    createPlaceInteraction
};
