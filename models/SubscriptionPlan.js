const mongoose = require('mongoose');
const {
    ANALYTICS_ITEM_VALUES
} = require('../constants/analyticsItemsConfig');

// A subscription plan, managed by the admin.
// durationDays is the length of the subscription.
// analyticsItems is the list of analytics items the plan unlocks.
const subscriptionPlanSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 80
        },

        description: {
            type: String,
            trim: true,
            maxlength: 300,
            default: ''
        },

        // How long the subscription lasts, in days. It starts when the admin
        // approves a place with this plan.
        durationDays: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: 'durationDays must be a whole number of days.'
            }
        },

        analyticsItems: {
            type: [
                {
                    type: String,
                    enum: ANALYTICS_ITEM_VALUES
                }
            ],
            default: []
        },

        // An inactive plan cannot be given to places any more.
        // Places that already have it keep their access.
        isActive: {
            type: Boolean,
            default: true
        },
        features: {
            offersAndDiscounts: {
                type: Boolean,
                default: false
            }
        }
    },
    { timestamps: true }
);

// Plan names are unique, ignoring upper/lower case.
subscriptionPlanSchema.index(
    { name: 1 },
    { unique: true, collation: { locale: 'en', strength: 2 } }
);

module.exports = mongoose.model('SubscriptionPlan', subscriptionPlanSchema);
