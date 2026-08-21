const Settings = require('../models/Settings');


// ==========================================
// ADMIN - GET SETTINGS
// ==========================================

exports.getSettings = async (req, res, next) => {
    try {

        const settings = await Settings.getSingleton();

        res.status(200).json(settings);

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// ==========================================
// ADMIN - UPDATE SETTINGS
// ==========================================

exports.updateSettings = async (req, res, next) => {
    try {

        const { subscriptionExpiryWarningDays } = req.body;

        const update = {};

        if (subscriptionExpiryWarningDays !== undefined) {

            const days = Number(subscriptionExpiryWarningDays);

            if (!Number.isFinite(days) || days < 1 || days > 90) {
                const error = new Error(
                    'subscriptionExpiryWarningDays must be a number between 1 and 90'
                );
                error.statusCode = 422;
                throw error;
            }

            update.subscriptionExpiryWarningDays = days;
        }

        // Make sure the singleton document exists first (creates it with
        // defaults on first use), then apply whichever fields were sent.
        await Settings.getSingleton();

        const settings = await Settings.findOneAndUpdate(
            {},
            update,
            { new: true, runValidators: true }
        );

        res.status(200).json({
            message: 'Settings updated successfully',
            settings
        });

    } catch (err) {

        if (err.name === 'ValidationError') {
            err.statusCode = 422;
        }

        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};