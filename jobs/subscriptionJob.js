const Place = require('../models/Place');


// ==========================================
// CHECK EXPIRED SUBSCRIPTIONS
// ==========================================

const checkExpiredSubscriptions = async () => {

    try {

        const now = new Date();

        const result = await Place.updateMany(

            {
                // Only currently active subscriptions
                subscriptionStatus: 'active',

                // Subscription has expired
                subscriptionExpiresAt: {
                    $lte: now
                }
            },

            {
                $set: {
                    subscriptionStatus: 'suspended'
                }
            }
        );


        if (result.modifiedCount > 0) {

            console.log(
                `[Subscription Job] ${result.modifiedCount} place(s) suspended because their subscription expired.`
            );
        }

    } catch (error) {

        console.error(
            '[Subscription Job] Failed:',
            error.message
        );
    }
};


// ==========================================
// START SUBSCRIPTION JOB
// ==========================================
//
// Runs once when the server starts,
// then checks every minute.
//

const startSubscriptionJob = () => {

    // Run immediately when the server starts
    checkExpiredSubscriptions();


    // Check every 1 minute
    setInterval(() => {

        checkExpiredSubscriptions();

    }, 60 * 1000);
};


module.exports = {
    startSubscriptionJob,
    checkExpiredSubscriptions
};