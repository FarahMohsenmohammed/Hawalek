const Place = require('../models/Place');
const User = require('../models/User');
const Notification = require('../models/Notification');
const Review = require('../models/Review');

const {
    sendPushNotification
} = require('../services/notificationService');


// ==========================================
// OWNER
// ==========================================

// Owner creates a place
// ==========================================
// OWNER
// ==========================================

// Owner creates a place
exports.createPlace = async (req, res, next) => {
    try {
        const {
            category,
            district,
            placeName,
            businessPhones,
            address,
            description,
            location,
            openingTime,
            closingTime,
            isOpen24h,
            subscriptionDuration
        } = req.body;

        const duration = Number(subscriptionDuration);

        if (!duration || duration <= 0) {
            const error = new Error(
                'Subscription duration must be greater than 0'
            );

            error.statusCode = 422;
            throw error;
        }

        const subscriptionStartDate = new Date();

        const subscriptionExpiresAt = new Date(
            subscriptionStartDate.getTime() +
            duration * 24 * 60 * 60 * 1000
        );

        const place = await Place.create({
            owner: req.userId,

            category,
            district,
            placeName,
            businessPhones,
            address,
            description,
            location,

            openingTime,
            closingTime,
            isOpen24h,

            subscriptionDuration: duration,
            subscriptionStartDate,
            subscriptionExpiresAt,
            subscriptionStatus: 'active',

            // Admin must approve first
            approvalStatus: 'pending'
        });

        res.status(201).json({
            message: 'Place created successfully',
            place
        });

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};

// ==========================================
// OWNER - MY PLACES
// ==========================================

// Owner gets his own places
exports.getMyPlaces = async (req, res, next) => {
    try {
        const places = await Place.find({
            owner: req.userId
        })
            .populate('category', 'name')
            .populate('district', 'name cityName');

        res.status(200).json(places);

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// Owner gets one of his own places
exports.getMyPlaceById = async (req, res, next) => {
    try {
        const place = await Place.findOne({
            _id: req.params.id,
            owner: req.userId
        })
            .populate('category', 'name')
            .populate('district', 'name cityName');

        if (!place) {
            const error = new Error('Place not found');
            error.statusCode = 404;
            throw error;
        }

        res.status(200).json(place);

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// Owner updates his place
// ==========================================
// OWNER - UPDATE PLACE
// ==========================================
// ==========================================
// OWNER - UPDATE PLACE
// ==========================================

exports.updatePlace = async (req, res, next) => {
    try {
        const place = await Place.findOne({
            _id: req.params.id,
            owner: req.userId
        });

        if (!place) {
            const error = new Error('Place not found');
            error.statusCode = 404;
            throw error;
        }

        const {
            category,
            district,
            placeName,
            businessPhones,
            address,
            description,
            location,
            openingTime,
            closingTime,
            isOpen24h
        } = req.body;

        if (category !== undefined) {
            place.category = category;
        }

        if (district !== undefined) {
            place.district = district;
        }

        if (placeName !== undefined) {
            place.placeName = placeName;
        }

        if (businessPhones !== undefined) {
            place.businessPhones = businessPhones;
        }

        if (address !== undefined) {
            place.address = address;
        }

        if (description !== undefined) {
            place.description = description;
        }

        if (location !== undefined) {
            place.location = location;
        }

        if (openingTime !== undefined) {
            place.openingTime = openingTime;
        }

        if (closingTime !== undefined) {
            place.closingTime = closingTime;
        }

        if (isOpen24h !== undefined) {
            place.isOpen24h = isOpen24h;
        }

        await place.save();

        res.status(200).json({
            message: 'Place updated successfully',
            place
        });

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};
// ==========================================
// OWNER - DASHBOARD
// ==========================================

exports.getOwnerDashboard = async (req, res, next) => {
    try {

        // Get all places owned by current owner
        const places = await Place.find({
            owner: req.userId
        })
            .populate('category', 'name')
            .populate('district', 'name cityName');

        // ==========================================
        // OWNER HAS NO PLACES
        // ==========================================

        if (!places.length) {
            return res.status(200).json({
                totalPlaces: 0,
                totalReviews: 0,
                averageRating: 0,
                places: []
            });
        }

        // Get IDs of owner's places
        const placeIds = places.map(place => place._id);

        // ==========================================
        // REVIEWS STATISTICS
        // ==========================================

        const reviewStats = await Review.aggregate([
            {
                $match: {
                    place: {
                        $in: placeIds
                    }
                }
            },
            {
                $group: {
                    _id: null,

                    totalReviews: {
                        $sum: 1
                    },

                    averageRating: {
                        $avg: '$rating'
                    }
                }
            }
        ]);

        const totalReviews =
            reviewStats.length > 0
                ? reviewStats[0].totalReviews
                : 0;

        const averageRating =
            reviewStats.length > 0
                ? Number(
                    reviewStats[0].averageRating.toFixed(1)
                )
                : 0;

        // ==========================================
        // RESPONSE
        // ==========================================

        res.status(200).json({
            totalPlaces: places.length,
            totalReviews,
            averageRating,
            places
        });

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};



// ==========================================
// EXPLORER / PUBLIC
// ==========================================

// Explorer gets approved + active places
exports.getPlaces = async (req, res, next) => {
    try {
        const {
            search,
            category,
            district
        } = req.query;

        const filter = {
            approvalStatus: 'approved',
            subscriptionStatus: 'active',
            subscriptionExpiresAt: {
                $gt: new Date()
            }
        };

        if (search) {
            filter.placeName = {
                $regex: search,
                $options: 'i'
            };
        }

        if (category) {
            filter.category = category;
        }

        if (district) {
            filter.district = district;
        }

        const places = await Place.find(filter)
            .populate('category', 'name')
            .populate('district', 'name cityName')
            .populate('owner', 'fullName');

        res.status(200).json(places);

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// Explorer gets one approved + active place
exports.getPlaceById = async (req, res, next) => {
    try {
        const place = await Place.findOne({
            _id: req.params.id,
            approvalStatus: 'approved',
            subscriptionStatus: 'active',
            subscriptionExpiresAt: {
                $gt: new Date()
            }
        })
            .populate('category', 'name')
            .populate('district', 'name cityName')
            .populate('owner', 'fullName');

        if (!place) {
            const error = new Error('Place not found');
            error.statusCode = 404;
            throw error;
        }

        res.status(200).json(place);

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// EXPLORER - NEARBY PLACES
// ==========================================

exports.getNearbyPlaces = async (req, res, next) => {
    try {
        const user = await User.findById(req.userId);

        if (
            !user ||
            !user.location ||
            !user.location.coordinates ||
            user.location.coordinates.length !== 2
        ) {
            const error = new Error(
                'Your location is not available'
            );

            error.statusCode = 400;
            throw error;
        }

        const [longitude, latitude] = user.location.coordinates;

        // Search radius = 5 kilometers
        const MAX_DISTANCE = 5000;

        const places = await Place.find({
            approvalStatus: 'approved',
            subscriptionStatus: 'active',
            subscriptionExpiresAt: {
                $gt: new Date()
            },

            location: {
                $near: {
                    $geometry: {
                        type: 'Point',
                        coordinates: [
                            longitude,
                            latitude
                        ]
                    },
                    $maxDistance: MAX_DISTANCE
                }
            }
        })
            .populate('category', 'name')
            .populate('district', 'name cityName')
            .populate('owner', 'fullName');

        res.status(200).json({
            message: 'Nearby places retrieved successfully',
            places
        });

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// ADMIN
// ==========================================

// Admin gets all places
exports.getAllPlacesForAdmin = async (req, res, next) => {
    try {
        const places = await Place.find()
            .populate('owner', 'fullName email')
            .populate('category', 'name')
            .populate('district', 'name cityName');

        res.status(200).json(places);

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// ADMIN - APPROVE PLACE
// ==========================================

exports.approvePlace = async (req, res, next) => {
    try {

        const place = await Place.findByIdAndUpdate(
            req.params.id,
            {
                approvalStatus: 'approved'
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!place) {
            const error = new Error('Place not found');
            error.statusCode = 404;
            throw error;
        }


        // ==========================================
        // FIND NEARBY EXPLORERS
        // ==========================================

        const nearbyExplorers = await User.find({
            role: 'explorer',
            status: 'active',

            location: {
                $near: {
                    $geometry: {
                        type: 'Point',
                        coordinates: place.location.coordinates
                    },
                    $maxDistance: 5000
                }
            }
        });


        // ==========================================
        // CREATE NOTIFICATION
        // ==========================================

        for (const explorer of nearbyExplorers) {

            try {

                await Notification.create({
                    user: explorer._id,

                    title: 'New place near you',

                    body:
                        `${place.placeName} is now available near you.`,

                    type: 'new_place',

                    isRead: false
                });


                // ==========================================
                // PUSH NOTIFICATION
                // ==========================================

                if (explorer.fcmToken) {

                    try {

                        await sendPushNotification({
                            fcmToken: explorer.fcmToken,

                            title: 'New place near you',

                            body:
                                `${place.placeName} is now available near you.`,

                            data: {
                                type: 'new_place',

                                placeId:
                                    place._id.toString()
                            }
                        });

                    } catch (pushError) {

                        // Push notification failure
                        // should not cancel the database notification

                        console.log(
                            'Push notification failed:',
                            pushError.message
                        );
                    }
                }

            } catch (notificationError) {

                console.log(
                    'Notification creation failed:',
                    notificationError.message
                );
            }
        }


        res.status(200).json({
            message: 'Place approved successfully',

            place,

            notificationsSent:
                nearbyExplorers.length
        });

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// ADMIN - REJECT PLACE
// ==========================================

exports.rejectPlace = async (req, res, next) => {
    try {

        const place = await Place.findByIdAndUpdate(
            req.params.id,
            {
                approvalStatus: 'rejected'
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!place) {
            const error = new Error('Place not found');
            error.statusCode = 404;
            throw error;
        }

        res.status(200).json({
            message: 'Place rejected successfully',
            place
        });

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
//  - DELETE PLACE
// ==========================================

// ==========================================
// OWNER - DELETE MY PLACE
// ==========================================

exports.deleteMyPlace = async (req, res, next) => {
    try {

        const place = await Place.findOne({
            _id: req.params.id,
            owner: req.userId
        });

        if (!place) {
            const error = new Error(
                'Place not found or you are not the owner'
            );

            error.statusCode = 404;
            throw error;
        }

        await Place.findByIdAndDelete(place._id);

        res.status(200).json({
            message: 'Your place has been deleted successfully'
        });

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// ADMIN - DELETE ANY PLACE
// ==========================================

exports.deletePlace = async (req, res, next) => {
    try {

        const place = await Place.findById(req.params.id);

        if (!place) {
            const error = new Error('Place not found');

            error.statusCode = 404;
            throw error;
        }

        await Place.findByIdAndDelete(place._id);

        res.status(200).json({
            message: 'Place deleted successfully'
        });

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};