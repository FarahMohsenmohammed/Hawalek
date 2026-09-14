const mongoose = require('mongoose');

const visitSchema = new mongoose.Schema(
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

        enteredAt: {
            type: Date,
            required: true
        },

        exitedAt: {
            type: Date,
            default: null
        },

        durationMinutes: {
            type: Number,
            default: 0
        },

        verificationMethod: {
            type: String,
            enum: ['gps'],
            default: 'gps'
        },

        distanceMeters: {
            type: Number,
            required: true
        },

        requiredDurationMinutes: {
            type: Number,
            required: true
        },

        status: {
            type: String,
            enum: ['active', 'completed', 'cancelled'],
            default: 'active'
        }
    },
    {
        timestamps: true
    }
);

visitSchema.index({
    user: 1,
    place: 1
});

module.exports = mongoose.model('Visit', visitSchema);