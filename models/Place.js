const mongoose = require('mongoose');

const menuImageSchema = new mongoose.Schema(
    {
        imageUrl: {
            type: String,
            required: true
        }
    },
    {
        _id: true,
        timestamps: true
    }
);

const placeSchema = new mongoose.Schema(
    {
        // Relationships
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },

        category: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Category',
            required: true
        },

        district: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'District',
            required: true
        },

        // Place information
        placeName: {
            type: String,
            required: true,
            trim: true
        },

        businessPhones: {
            type: [String],
            required: true,
            validate: {
                validator: value => value.length > 0,
                message: 'At least one business phone is required'
            }
        },

        address: {
            type: String,
            required: true,
            trim: true
        },

        description: {
            type: String,
            default: ''
        },


        menuImages: [menuImageSchema],

        // Location
        location: {
            type: {
                type: String,
                enum: ['Point'],
                default: 'Point'
            },

            coordinates: {
                type: [Number],
                required: true
            }
        },

        // Working hours
        openingTime: {
            type: String
        },

        closingTime: {
            type: String
        },
        isOpen24h: {
            type: Boolean,
            default: false
        },

        // Subscription
        subscriptionDuration: {
            type: Number,
            required: true,
            min: 1
        },

        subscriptionStartDate: {
            type: Date,
            default: Date.now,
            required: true
        },

        subscriptionExpiresAt: {
            type: Date,
            required: true
        },

        subscriptionStatus: {
            type: String,
            enum: ['active', 'expired', 'cancelled'],
            default: 'active'
        },

        // Admin approval
        approvalStatus: {
            type: String,
            enum: [
                'pending',
                'approved',
                'rejected',
                'flagged'
            ],
            default: 'pending'
        }
    },
    {
        timestamps: true
    }
);

// Nearby places
placeSchema.index({
    location: '2dsphere'
});

module.exports = mongoose.model('Place', placeSchema);