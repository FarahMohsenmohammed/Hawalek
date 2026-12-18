const PlaceInteraction = require('../models/PlaceInteraction');
const { EVENT_TYPES } = require('../constants/placeInteractionEventTypes');

// Automatically classify the first details view and subsequent views.
const trackPlaceView = async ({ userId, placeId }) => {
    try {
        await PlaceInteraction.create({
            user: userId,
            place: placeId,
            eventType: EVENT_TYPES.PAGE_VIEW
        });

        return EVENT_TYPES.PAGE_VIEW;
    } catch (error) {
        // A duplicate page_view means this user has already viewed this place.
        // The unique index protects against simultaneous first requests.
        if (error.code === 11000) {
            await PlaceInteraction.create({
                user: userId,
                place: placeId,
                eventType: EVENT_TYPES.RETURN_VISIT
            });

            return EVENT_TYPES.RETURN_VISIT;
        }

        throw error;
    }
};

// Record an explicit interaction initiated by the Explorer.
const trackPlaceInteraction = async ({ userId, placeId, eventType }) => {
    return PlaceInteraction.create({
        user: userId,
        place: placeId,
        eventType
    });
};

module.exports = {
    trackPlaceView,
    trackPlaceInteraction
};