const mongoose = require('mongoose');
const { EVENT_TYPES } = require('../constants/placeInteractionEventTypes');

// One document per interaction. Events are never updated, so only
// createdAt is stored. Every event belongs to exactly one Place, so
// analytics stay separate per Place even for owners with many Places.
const placeInteractionSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },

        place: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Place',
            required: true
        },

        eventType: {
            type: String,
            enum: Object.values(EVENT_TYPES),
            required: true
        }
    },
    {
        timestamps: {
            createdAt: true,
            updatedAt: false
        }
    }
);

// Used by Owner Analytics: count events of a type for a Place inside a
// time range (last 7 / 30 / 90 days).
placeInteractionSchema.index({
    place: 1,
    eventType: 1,
    createdAt: -1
});

// A user can have only ONE page_view per Place. The database enforces
// this, so two simultaneous requests cannot both become a "first visit".
// Every later open of the same Place is stored as a return_visit.
placeInteractionSchema.index(
    {
        user: 1,
        place: 1
    },
    {
        unique: true,
        partialFilterExpression: {
            eventType: EVENT_TYPES.PAGE_VIEW
        }
    }
);

module.exports = mongoose.model('PlaceInteraction', placeInteractionSchema);