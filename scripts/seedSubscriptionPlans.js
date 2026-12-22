// Creates a default plan that unlocks every analytics item, so places can
// have a plan while the admin sets up the real ones.
// Safe to run more than once: an existing plan is left untouched.
//
//   node scripts/seedSubscriptionPlans.js
//   node scripts/seedSubscriptionPlans.js --assign-existing
//     also gives the plan to places with an active subscription and no plan.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const Place = require('../models/Place');
const { ANALYTICS_ITEM_VALUES } = require('../constants/analyticsItemsConfig');

const DEFAULT_PLAN = {
    name: 'Full Analytics',
    description: 'Default plan. Unlocks every analytics item.',
    durationDays: 30,
    analyticsItems: ANALYTICS_ITEM_VALUES,
    isActive: true
};

(async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        await SubscriptionPlan.init();

        const { name, ...fieldsOnInsert } = DEFAULT_PLAN;

        const plan = await SubscriptionPlan.findOneAndUpdate(
            { name },
            { $setOnInsert: fieldsOnInsert },
            {
                upsert: true,
                new: true,
                collation: { locale: 'en', strength: 2 }
            }
        );

        console.log(`Plan ready: "${plan.name}" (${plan._id})`);

        if (process.argv.includes('--assign-existing')) {
            const result = await Place.updateMany(
                {
                    subscriptionStatus: 'active',
                    subscriptionPlan: null
                },
                { $set: { subscriptionPlan: plan._id } }
            );

            console.log(`Places given this plan: ${result.modifiedCount}`);
        }
    } catch (err) {
        console.error(err);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
})();
