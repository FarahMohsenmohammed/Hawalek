const {
    getPopularPlaces: findPopularPlaces
} = require('../services/placePopularityService');

// ==========================================
// EXPLORER / PUBLIC - POPULAR PLACES BY GOVERNORATE
// ==========================================
// Query (all optional): governorate=<name, e.g. Beni Suef>
//                       limit=<places per governorate, 1-50, default 10>
// No governorate means every governorate.

exports.getPopularPlaces = async (req, res, next) => {
    try {

        const popularPlaces = await findPopularPlaces({
            governorate: req.query.governorate,
            limit: req.query.limit
        });

        res.status(200).json(popularPlaces);

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};
