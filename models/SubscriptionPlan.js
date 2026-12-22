const mongoose = require('mongoose');

// A subscription plan. The admin creates the plans and decides which features
// each one includes. A place is linked to one plan (Place.subscriptionPlan).
const subscriptionPlanSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            unique: true
        },

        description: {
            type: String,
            trim: true,
            default: ''
        },

        // An inactive plan gives none of its features.
        isActive: {
            type: Boolean,
            default: true
        },

        // Features included in the plan (set by the admin).
        features: {
            offersAndDiscounts: {
                type: Boolean,
                default: false
            }
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model('SubscriptionPlan', subscriptionPlanSchema);
