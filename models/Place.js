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
        // ==========================================
        // RELATIONSHIPS
        // ==========================================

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
        // ==========================================
        // ADDRESS DATA (Governorate / City / District)
        // ==========================================
        // The owner enters governorate, city and district separately.
        // The governorate is NOT derived from the city.
        // (district is the reference defined above.)
        //
        // Required for new places only, so places created before these
        // fields existed can still be saved (e.g. by admin approval).

        governorate: {
            type: String,
            trim: true,
            required: function () {
                return this.isNew;
            }
        },

        city: {
            type: String,
            trim: true,
            required: function () {
                return this.isNew;
            }
        },

        // ==========================================
        // PLACE INFORMATION
        // ==========================================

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
        // SocialMedia
        socialMedia: {
            facebook: {
                type: String,
                trim: true,
                default: ''
            },

            instagram: {
                type: String,
                trim: true,
                default: ''
            },

            tiktok: {
                type: String,
                trim: true,
                default: ''
            }
        },


        menuImages: [menuImageSchema],

        // ==========================================
        // LOCATION
        // ==========================================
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
                        if (!Array.isArray(value) || value.length !== 2) {
                            return false;
                        }

                        const [lng, lat] = value;

                        return (
                            lng >= -180 &&
                            lng <= 180 &&
                            lat >= -90 &&
                            lat <= 90
                        );
                    },

                    message:
                        'coordinates must be [lng, lat] with lng in [-180,180] and lat in [-90,90]'
                }
            }
        },

        // ==========================================
        // WORKING HOURS
        // ==========================================
        openingTime: {
            type: String,
            required: function () {
                return !this.isOpen24h;
            }
        },

        closingTime: {
            type: String,
            required: function () {
                return !this.isOpen24h;
            }
        },

        isOpen24h: {
            type: Boolean,
            default: false
        },

        // ==========================================
        // SUBSCRIPTION
        // ==========================================

        // Admin sets this value.
        // Owner does NOT set it when creating the place.
        subscriptionDuration: {
            type: Number,
            min: 1
        },

        // Set when admin activates/approves the subscription.
        subscriptionStartDate: {
            type: Date
        },

        // Automatically calculated from:
        // subscriptionStartDate + subscriptionDuration
        subscriptionExpiresAt: {
            type: Date
        },

        subscriptionStatus: {
            type: String,
            enum: [
                'pending',
                'active',
                'expired',
                'suspended',
                'cancelled'
            ],
            default: 'pending'
        },
        // The plan (features) of the place. Set by the admin.
        subscriptionPlan: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'SubscriptionPlan',
            default: null
        },

        // ==========================================
        // ADMIN APPROVAL
        // ==========================================
        approvalStatus: {
            type: String,
            enum: [
                'pending',
                'approved',
                'rejected',
                'flagged'
            ],
            default: 'pending'
        },
        
        features: 
        [{ type: mongoose.Schema.Types.ObjectId, ref: 'Feature' }],
    },

    {
        timestamps: true
    }
);

// ==========================================
// SUBSCRIPTION EXPIRATION CALCULATION
// ==========================================
placeSchema.pre('save', function (next) {
    if (
        this.subscriptionStartDate &&
        this.subscriptionDuration &&
        (
            this.isModified('subscriptionStartDate') ||
            this.isModified('subscriptionDuration') ||
            this.isNew
        )
    ) {
        const expires = new Date(this.subscriptionStartDate);

        expires.setDate(
            expires.getDate() + this.subscriptionDuration
        );

        this.subscriptionExpiresAt = expires;
    }

    next();
});

// ==========================================
// GEO INDEX
// ==========================================
placeSchema.index({
    location: '2dsphere'
});

// ==========================================
// COMMON QUERY INDEXES
// ==========================================

placeSchema.index({ owner: 1 });
placeSchema.index({ category: 1 });
placeSchema.index({ district: 1 });
placeSchema.index({ approvalStatus: 1 });
placeSchema.index({ subscriptionStatus: 1 });
placeSchema.index({ subscriptionExpiresAt: 1 });
placeSchema.index({ features: 1 });
module.exports = mongoose.model('Place', placeSchema);