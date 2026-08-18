const cron = require('node-cron');
const Place = require('../models/Place');

const startSubscriptionJob = () => {

    // Runs every minute
    cron.schedule('* * * * *', async () => {
        try {

            const now = new Date();

            const result = await Place.updateMany(
                {
                    subscriptionStatus: 'active',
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
                    `${result.modifiedCount} place(s) suspended`
                );
            }

        } catch (error) {
            console.error(
                'Subscription job error:',
                error
            );
        }
    });
};

module.exports = startSubscriptionJob;