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
                required: true,
                validate: {
                    validator: (value) => {
                        if (!Array.isArray(value) || value.length !== 2) return false;
                        const [lng, lat] = value;
                        return lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90;
                    },
                    message: 'coordinates must be [lng, lat] with lng in [-180,180] and lat in [-90,90]'
                }
            }
        },

        // Working hours
        openingTime: {
            type: String,
            required: function () { return !this.isOpen24h; }
        },

        closingTime: {
            type: String,
            required: function () { return !this.isOpen24h; }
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

        // Auto-computed in the pre-save hook below from
        // subscriptionStartDate + subscriptionDuration, so it's no longer
        // possible for it to drift out of sync with those two fields.
        // subscriptionDuration is assumed to be in days - adjust the hook
        // if it's meant to be months.
        subscriptionExpiresAt: {
            type: Date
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

// Keep subscriptionExpiresAt consistent with start date + duration whenever
// either one changes, instead of relying on callers to compute it correctly.
placeSchema.pre('save', function (next) {

    if (this.isModified('subscriptionStartDate') || this.isModified('subscriptionDuration') || this.isNew) {

        const start = this.subscriptionStartDate || new Date();
        const expires = new Date(start);
        expires.setDate(expires.getDate() + this.subscriptionDuration);

        this.subscriptionExpiresAt = expires;
    }

    next();
});

// Nearby places
placeSchema.index({
    location: '2dsphere'
});

// Common query patterns: an owner's places, browsing by category/district,
// and the admin approval queue.
placeSchema.index({ owner: 1 });
placeSchema.index({ category: 1 });
placeSchema.index({ district: 1 });
placeSchema.index({ approvalStatus: 1 });

module.exports = mongoose.model('Place', placeSchema);