const mongoose = require('mongoose');

const Place = require('../models/Place');
const User = require('../models/User');
const Notification = require('../models/Notification');
const Review = require('../models/Review');
const PlaceMenuImage = require('../models/PlaceMenuImage');
const PlaceImage = require('../models/PlaceImage');
const { trackPlaceView } = require('../services/placeInteractionService');
const { trackSearch } = require('../services/recentSearchService');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const cloudinary = require('cloudinary').v2;
const Feature = require('../models/Feature')
const {
    sendPushNotification
} = require('../services/notificationService');

const isValidObjectId = (id) =>
    mongoose.Types.ObjectId.isValid(id);

// ==========================================
// FEATURE IDS
// ==========================================
// Accepts "a,b", ["a", "b"] or repeated query params.
const parseIdList = (value) => {
    if (value === undefined || value === '') return [];

    const raw = Array.isArray(value) ? value : String(value).split(',');
    const ids = [...new Set(raw.map(v => String(v).trim()).filter(Boolean))];

    const bad = ids.find(id => !isValidObjectId(id));
    if (bad) {
        const error = new Error(`Invalid feature id: ${bad}`);
        error.statusCode = 400;
        throw error;
    }

    return ids;
};

const assertFeaturesExist = async (ids) => {
    if (!ids.length) return;

    const count = await Feature.countDocuments({ _id: { $in: ids } });
    if (count !== ids.length) {
        const error = new Error('One or more features do not exist');
        error.statusCode = 400;
        throw error;
    }
};

// ==========================================
// NEARBY RADIUS (in meters)
// ==========================================
// Used for explorer-facing nearby places
// and notifying nearby explorers when a place
// is approved.

const NEARBY_RADIUS_METERS = 1000;


// ==========================================
// "RECOMMENDED" SORT WEIGHTS (nearby places)
// ==========================================
// recommendedScore = DISTANCE_WEIGHT * closeness(0-1) + RATING_WEIGHT * (avgRating/5)
// Distance still carries more weight since this is a "nearby" endpoint -
// rating nudges the ranking rather than overriding proximity entirely.
// A place with zero reviews gets a rating contribution of 0, so it will
// rank by distance alone until it earns reviews.

const DISTANCE_WEIGHT = 0.6;
const RATING_WEIGHT = 0.4;


// ==========================================
// APPROVAL-SENSITIVE FIELDS
// ==========================================

const APPROVAL_SENSITIVE_FIELDS = [
    'category',
    'governorate',
    'city',
    'district',
    'placeName',
    'address',
    'location',
    'businessPhones'
];


// ==========================================
// CLOUDINARY
// ==========================================

const extractCloudinaryPublicId = (imageUrl) => {

    if (!imageUrl || !imageUrl.includes('/upload/')) {
        return null;
    }

    const afterUpload = imageUrl.split('/upload/')[1];

    if (!afterUpload) {
        return null;
    }

    return afterUpload
        .split('/')
        .slice(1)
        .join('/')
        .replace(/\.[^/.]+$/, '');
};


// ==========================================
// CALCULATE DISTANCE BETWEEN TWO POINTS
// ==========================================
// Returns distance in meters.
//
// coordinates format:
// [longitude, latitude]

const calculateDistanceInMeters = (
    longitude1,
    latitude1,
    longitude2,
    latitude2
) => {

    const EARTH_RADIUS_METERS = 6371000;

    const toRadians = (degrees) =>
        degrees * Math.PI / 180;

    const lat1 = toRadians(latitude1);
    const lat2 = toRadians(latitude2);

    const deltaLat =
        toRadians(latitude2 - latitude1);

    const deltaLon =
        toRadians(longitude2 - longitude1);

    const a =
        Math.sin(deltaLat / 2) *
        Math.sin(deltaLat / 2) +

        Math.cos(lat1) *
        Math.cos(lat2) *
        Math.sin(deltaLon / 2) *
        Math.sin(deltaLon / 2);

    const c =
        2 *
        Math.atan2(
            Math.sqrt(a),
            Math.sqrt(1 - a)
        );

    return EARTH_RADIUS_METERS * c;
};


// ==========================================
// CASCADE DELETE PLACE IMAGES
// ==========================================

const cascadeDeletePlaceImages = async (placeId) => {

    const menuImages = await PlaceMenuImage.find({
        place: placeId
    });

    const menuImageIds = menuImages.map(
        image => image._id
    );

    const placeImages = menuImageIds.length
        ? await PlaceImage.find({
            menuImage: {
                $in: menuImageIds
            }
        })
        : [];

    const allImages = [
        ...menuImages,
        ...placeImages
    ];

    await Promise.allSettled(
        allImages.map(async (doc) => {

            const publicId =
                extractCloudinaryPublicId(
                    doc.imageUrl
                );

            if (publicId) {

                try {

                    await cloudinary.uploader.destroy(
                        publicId
                    );

                } catch (cloudErr) {

                    console.log(
                        'Cloudinary cleanup failed:',
                        cloudErr.message
                    );
                }
            }
        })
    );

    if (menuImageIds.length) {

        await PlaceImage.deleteMany({
            menuImage: {
                $in: menuImageIds
            }
        });
    }

    await PlaceMenuImage.deleteMany({
        place: placeId
    });
};


// ==========================================
// OWNER - CREATE PLACE
// ==========================================

exports.createPlace = async (req, res, next) => {

    try {

        const {
            category,
            governorate,
            city,
            district,
            placeName,
            businessPhones,
            address,
            description,
            socialMedia,
            location,
            openingTime,
            closingTime,
            isOpen24h,
            features,
        } = req.body;


        // ==========================================
        // VALIDATE CATEGORY
        // ==========================================

        if (
            category &&
            !isValidObjectId(category)
        ) {

            const error =
                new Error('Invalid category id');

            error.statusCode = 400;

            throw error;
        }


        // ==========================================
        // VALIDATE DISTRICT
        // ==========================================

        if (
            district &&
            !isValidObjectId(district)
        ) {

            const error =
                new Error('Invalid district id');

            error.statusCode = 400;

            throw error;
        }

        
        // ==========================================
        // VALIDATE FEATURES
        // ==========================================

        const featureIds = parseIdList(features);
        await assertFeaturesExist(featureIds);

        // ==========================================
        // CREATE PLACE
        // ==========================================
        //
        // Owner does NOT provide subscriptionDuration.
        // Admin sets it when approving the place.

        const place = await Place.create({

            owner: req.userId,

            category,
            governorate,
            city,
            district,

            placeName,

            businessPhones,

            address,

            description,
            socialMedia,
            location,

            openingTime,

            closingTime,

            isOpen24h,
            features: featureIds,

            subscriptionStatus: 'pending',

            approvalStatus: 'pending'
        });


        res.status(201).json({

            message:
                'Place created successfully',

            place
        });

    } catch (err) {

        if (err.name === 'ValidationError') {
            err.statusCode = 422;
        }

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// OWNER - MY PLACES
// ==========================================

exports.getMyPlaces = async (req, res, next) => {

    try {

        const places = await Place.find({
            owner: req.userId
        })
            .populate('category', 'name')
            .populate(
                'district',
                'name cityName'
            )
            .populate('features','name');


        res.status(200).json(
            places
        );

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// OWNER - GET MY PLACE BY ID
// ==========================================

exports.getMyPlaceById = async (req, res, next) => {

    try {

        if (
            !isValidObjectId(req.params.id)
        ) {

            const error =
                new Error('Invalid place id');

            error.statusCode = 400;

            throw error;
        }


        const place = await Place.findOne({

            _id: req.params.id,

            owner: req.userId

        })
            .populate('category', 'name')
            .populate(
                'district',
                'name cityName'
            )
            .populate('features', 'name');


        if (!place) {

            const error =
                new Error('Place not found');

            error.statusCode = 404;

            throw error;
        }


        res.status(200).json(
            place
        );

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// OWNER - FULL PLACE DETAILS
// ==========================================

exports.getMyPlaceFullDetails = async (
    req,
    res,
    next
) => {

    try {

        if (
            !isValidObjectId(req.params.id)
        ) {

            const error =
                new Error('Invalid place id');

            error.statusCode = 400;

            throw error;
        }


        const place = await Place.findOne({

            _id: req.params.id,

            owner: req.userId

        })
            .populate('category', 'name')
            .populate(
                'district',
                'name cityName'
            )
            .populate('features', 'name');

        if (!place) {

            const error =
                new Error('Place not found');

            error.statusCode = 404;

            throw error;
        }


        // ==========================================
        // MENU IMAGES
        // ==========================================

        const menuImages =
            await PlaceMenuImage.find({
                place: place._id
            });


        const menuImageIds =
            menuImages.map(
                image => image._id
            );


        // ==========================================
        // PLACE IMAGES
        // ==========================================

        const placeImages =
            menuImageIds.length
                ? await PlaceImage.find({
                    menuImage: {
                        $in: menuImageIds
                    }
                })
                : [];


        // ==========================================
        // REVIEW STATS
        // ==========================================

        const reviewStats =
            await Review.aggregate([

                {
                    $match: {
                        place: place._id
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
                    reviewStats[0]
                        .averageRating
                        .toFixed(1)
                )
                : 0;


        res.status(200).json({

            place,

            menuImages,

            placeImages,

            reviewStats: {

                totalReviews,

                averageRating
            }
        });

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// OWNER - UPDATE PLACE
// ==========================================

exports.updatePlace = async (
    req,
    res,
    next
) => {

    try {

        if (
            !isValidObjectId(req.params.id)
        ) {

            const error =
                new Error('Invalid place id');

            error.statusCode = 400;

            throw error;
        }


        const place = await Place.findOne({

            _id: req.params.id,

            owner: req.userId

        });


        if (!place) {

            const error =
                new Error('Place not found');

            error.statusCode = 404;

            throw error;
        }


        const {
            category,
            governorate,
            city,
            district,
            placeName,
            businessPhones,
            address,
            description,
            socialMedia,
            location,
            openingTime,
            closingTime,
            isOpen24h,
            features
        } = req.body;


        // ==========================================
        // CATEGORY
        // ==========================================

        if (category !== undefined) {

            if (
                !isValidObjectId(category)
            ) {

                const error =
                    new Error(
                        'Invalid category id'
                    );

                error.statusCode = 400;

                throw error;
            }

            place.category = category;
        }

                // ==========================================
        // GOVERNORATE
        // ==========================================

        if (governorate !== undefined) {

            if (
                typeof governorate !== 'string' ||
                !governorate.trim()
            ) {

                const error =
                    new Error(
                        'governorate cannot be empty'
                    );

                error.statusCode = 400;

                throw error;
            }

            place.governorate = governorate;
        }


        // ==========================================
        // CITY
        // ==========================================

        if (city !== undefined) {

            if (
                typeof city !== 'string' ||
                !city.trim()
            ) {

                const error =
                    new Error(
                        'city cannot be empty'
                    );

                error.statusCode = 400;

                throw error;
            }

            place.city = city;
        }
        // ==========================================
        // DISTRICT
        // ==========================================

        if (district !== undefined) {

            if (
                !isValidObjectId(district)
            ) {

                const error =
                    new Error(
                        'Invalid district id'
                    );

                error.statusCode = 400;

                throw error;
            }

            place.district = district;
        }


        // ==========================================
        // PLACE NAME
        // ==========================================

        if (placeName !== undefined) {
            place.placeName = placeName;
        }


        // ==========================================
        // BUSINESS PHONES
        // ==========================================

        if (businessPhones !== undefined) {
            place.businessPhones =
                businessPhones;
        }


        // ==========================================
        // ADDRESS
        // ==========================================

        if (address !== undefined) {
            place.address = address;
        }


        // ==========================================
        // DESCRIPTION
        // ==========================================

        if (description !== undefined) {
            place.description =
                description;
        }

        // ==========================================
        // SOCIAL MEDIA
        // ==========================================

        if (socialMedia !== undefined) {
            place.socialMedia = {
                facebook:
                    socialMedia.facebook ??
                    place.socialMedia?.facebook ??
                    '',

                instagram:
                    socialMedia.instagram ??
                    place.socialMedia?.instagram ??
                    '',

                tiktok:
                    socialMedia.tiktok ??
                    place.socialMedia?.tiktok ??
                    ''
            };
        }

        // ==========================================
        // LOCATION
        // ==========================================

        if (location !== undefined) {
            place.location = location;
        }


        // ==========================================
        // OPENING TIME
        // ==========================================

        if (openingTime !== undefined) {
            place.openingTime =
                openingTime;
        }


        // ==========================================
        // CLOSING TIME
        // ==========================================

        if (closingTime !== undefined) {
            place.closingTime =
                closingTime;
        }


        // ==========================================
        // OPEN 24 HOURS
        // ==========================================

        if (isOpen24h !== undefined) {
            place.isOpen24h =
                isOpen24h;
        }

         // ==========================================
        // FEATURES
        // ==========================================
        // Not approval-sensitive: editing features keeps the place approved.

        if (features !== undefined) {
            const featureIds = parseIdList(features);
            await assertFeaturesExist(featureIds);
            place.features = featureIds;
        }

        // ==========================================
        // APPROVAL SENSITIVE CHANGES
        // ==========================================

        const touchedApprovalSensitiveField =
            APPROVAL_SENSITIVE_FIELDS.some(
                field => place.isModified(field)
            );


        if (
            touchedApprovalSensitiveField &&
            place.approvalStatus === 'approved'
        ) {

            place.approvalStatus =
                'pending';
        }


        await place.save();


        res.status(200).json({

            message:
                'Place updated successfully',

            place
        });

    } catch (err) {

        if (err.name === 'ValidationError') {
            err.statusCode = 422;
        }

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// OWNER - DASHBOARD
// ==========================================

exports.getOwnerDashboard = async (
    req,
    res,
    next
) => {

    try {

        const places = await Place.find({

            owner: req.userId

        })
            .populate('category', 'name')
            .populate(
                'district',
                'name cityName'
            )
            .populate('features', 'name');


        // ==========================================
        // NO PLACES
        // ==========================================

        if (!places.length) {

            return res.status(200).json({

                totalPlaces: 0,

                totalReviews: 0,

                averageRating: 0,

                approvalStatusCounts: {

                    pending: 0,

                    approved: 0,

                    rejected: 0,

                    flagged: 0
                },

                subscriptionStatusCounts: {

                    pending: 0,

                    active: 0,

                    expired: 0,

                    suspended: 0,

                    cancelled: 0
                },

                subscriptionAlerts: {

                    expired: [],

                    expiringSoon: []
                },

                places: []
            });
        }


        const placeIds =
            places.map(
                place => place._id
            );


        // ==========================================
        // OVERALL REVIEW STATS
        // ==========================================

        const overallReviewStats =
            await Review.aggregate([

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
            overallReviewStats.length > 0
                ? overallReviewStats[0]
                    .totalReviews
                : 0;


        const averageRating =
            overallReviewStats.length > 0
                ? Number(
                    overallReviewStats[0]
                        .averageRating
                        .toFixed(1)
                )
                : 0;


        // ==========================================
        // PER PLACE REVIEW STATS
        // ==========================================

        const reviewStatsByPlace =
            await Review.aggregate([

                {
                    $match: {

                        place: {
                            $in: placeIds
                        }
                    }
                },

                {
                    $group: {

                        _id: '$place',

                        totalReviews: {
                            $sum: 1
                        },

                        averageRating: {
                            $avg: '$rating'
                        }
                    }
                }
            ]);


        const reviewStatsMap =
            new Map(

                reviewStatsByPlace.map(
                    stat => [

                        stat._id.toString(),

                        {

                            totalReviews:
                                stat.totalReviews,

                            averageRating:
                                Number(
                                    stat.averageRating
                                        .toFixed(1)
                                )
                        }
                    ]
                )
            );


        // ==========================================
        // APPROVAL STATUS COUNTS
        // ==========================================

        const approvalStatusCounts = {

            pending: 0,

            approved: 0,

            rejected: 0,

            flagged: 0
        };


        // ==========================================
        // SUBSCRIPTION STATUS COUNTS
        // ==========================================

        const subscriptionStatusCounts = {

            pending: 0,

            active: 0,

            expired: 0,

            suspended: 0,

            cancelled: 0
        };


        for (const place of places) {

            if (
                Object.prototype.hasOwnProperty.call(
                    approvalStatusCounts,
                    place.approvalStatus
                )
            ) {

                approvalStatusCounts[
                    place.approvalStatus
                ] += 1;
            }


            if (
                Object.prototype.hasOwnProperty.call(
                    subscriptionStatusCounts,
                    place.subscriptionStatus
                )
            ) {

                subscriptionStatusCounts[
                    place.subscriptionStatus
                ] += 1;
            }
        }


        // ==========================================
        // SUBSCRIPTION ALERTS
        // ==========================================

        const now = new Date();

        const WARNING_DAYS = 3;


        const warningThreshold =
            new Date(
                now.getTime() +
                WARNING_DAYS *
                24 *
                60 *
                60 *
                1000
            );


        const expired = [];

        const expiringSoon = [];


        for (const place of places) {

            const expiresAt =
                place.subscriptionExpiresAt;


            if (!expiresAt) {
                continue;
            }


            const alertEntry = {

                placeId: place._id,

                placeName:
                    place.placeName,

                subscriptionStatus:
                    place.subscriptionStatus,

                subscriptionDuration:
                    place.subscriptionDuration,

                subscriptionStartDate:
                    place.subscriptionStartDate,

                subscriptionExpiresAt:
                    expiresAt
            };


            // ==========================================
            // EXPIRED / SUSPENDED
            // ==========================================

            if (expiresAt <= now) {

                expired.push({

                    ...alertEntry,

                    daysOverdue: Math.ceil(

                        (
                            now - expiresAt
                        ) /
                        (
                            24 *
                            60 *
                            60 *
                            1000
                        )
                    )
                });

                continue;
            }


            // ==========================================
            // EXPIRING SOON
            // ==========================================

            if (
                place.subscriptionStatus ===
                'active' &&
                expiresAt <=
                warningThreshold
            ) {

                expiringSoon.push({

                    ...alertEntry,

                    daysRemaining: Math.ceil(

                        (
                            expiresAt - now
                        ) /
                        (
                            24 *
                            60 *
                            60 *
                            1000
                        )
                    )
                });
            }
        }


        // ==========================================
        // ADD REVIEW STATS TO EACH PLACE
        // ==========================================

        const placesWithStats =
            places.map(place => {

                const stats =
                    reviewStatsMap.get(
                        place._id.toString()
                    ) || {

                        totalReviews: 0,

                        averageRating: 0
                    };


                return {

                    ...place.toObject(),

                    reviewStats: stats
                };
            });


        // ==========================================
        // RESPONSE
        // ==========================================

        res.status(200).json({

            totalPlaces:
                places.length,

            totalReviews,

            averageRating,

            approvalStatusCounts,

            subscriptionStatusCounts,

            subscriptionAlerts: {

                expired,

                expiringSoon
            },

            places: placesWithStats
        });

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// EXPLORER / PUBLIC - GET PLACES
// ==========================================

exports.getPlaces = async (
    req,
    res,
    next
) => {

    try {
      const { search, category, district, features } = req.query;

      const filter = {
        approvalStatus: "approved",

        subscriptionStatus: "active",

        subscriptionExpiresAt: {
          $gt: new Date(),
        },
      };

      // ==========================================
      // SEARCH
      // ==========================================

      if (search) {
        filter.placeName = {
          $regex: search,

          $options: "i",
        };
      }

      // ==========================================
      // CATEGORY
      // ==========================================

      if (category && isValidObjectId(category)) {
        filter.category = category;
      }

      // ==========================================
      // DISTRICT
      // ==========================================

      if (district && isValidObjectId(district)) {
        filter.district = district;
      }
      // ==========================================
      // FEATURES (place must have ALL selected)
      // ==========================================

      const featureIds = parseIdList(features);

      if (featureIds.length) {
        filter.features = { $all: featureIds };
      }
      // Saving the search is best-effort: it must never delay or break
      // the response. Only logged-in explorers have a search history.
      if (search && req.userId && req.userRole === "explorer") {
        trackSearch(req.userId, search);
      }
      const places = await Place.find(filter)

        .populate("category", "name")

        .populate("district", "name cityName")

        .populate("owner", "fullName")
        .populate("features", "name");

      res.status(200).json(places);
    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


        
// ==========================================
// EXPLORER / PUBLIC - GET PLACE BY ID
// ==========================================
exports.getPlaceById = async (
    req,
    res,
    next
) => {

    try {

        if (
            !isValidObjectId(
                req.params.id
            )
        ) {

            const error =
                new Error(
                    'Invalid place id'
                );

            error.statusCode = 400;

            throw error;
        }


        const place =
            await Place.findOne({

                _id: req.params.id,

                approvalStatus: 'approved',

                subscriptionStatus: 'active',

                subscriptionExpiresAt: {
                    $gt: new Date()
                }

            })

                .populate(
                    'category',
                    'name'
                )

                .populate(
                    'district',
                    'name cityName'
                )
                .populate(
                    'features',
                    'name'
                )


                .populate(
                    'owner',
                    'fullName'
                );


        if (!place) {

            const error =
                new Error(
                    'Place not found'
                );

            error.statusCode = 404;

            throw error;
        }

        // Tracking is best-effort: it must never delay or break the response.
        // First open of this place by this explorer -> page_view,
        // every later open -> return_visit (decided inside the service).

        if (req.userId && req.userRole === 'explorer') {
            trackPlaceView({
                userId: req.userId,
                placeId: place._id
            }).catch((trackingError) => {
                console.error(
                    'Place view tracking failed:',
                    trackingError.message
                );
            });
        }

        res.status(200).json(
            place
        );


    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};



// ==========================================
// EXPLORER - Suggested PLACES
// ==========================================
// suggested = places within 1 KM.
//
// IMPORTANT:
// This does NOT mean the user visited the place.
//
// It only means the place is geographically
// close to the user's current location.
//
// coordinates format:
// [longitude, latitude]

exports.getSuggestedPlaces = async (
    req,
    res,
    next
) => {

    try {

        // ==========================================
        // GET CURRENT USER
        // ==========================================

        const user =
            await User.findById(
                req.userId
            );


        if (!user) {

            const error =
                new Error(
                    'User not found'
                );

            error.statusCode = 404;

            throw error;
        }


        // ==========================================
        // VALIDATE USER LOCATION
        // ==========================================

        if (
            !user.location ||
            user.location.type !== 'Point' ||
            !Array.isArray(
                user.location.coordinates
            ) ||
            user.location.coordinates.length !== 2
        ) {

            const error =
                new Error(
                    'Your location is not available'
                );

            error.statusCode = 400;

            throw error;
        }


        const [
            longitude,
            latitude
        ] = user.location.coordinates;


        // ==========================================
        // VALIDATE COORDINATES
        // ==========================================

        if (
            typeof longitude !== 'number' ||
            typeof latitude !== 'number' ||
            longitude < -180 ||
            longitude > 180 ||
            latitude < -90 ||
            latitude > 90
        ) {

            const error =
                new Error(
                    'Your location coordinates are invalid'
                );

            error.statusCode = 400;

            throw error;
        }


        // ==========================================
        // FIND PLACES WITHIN 1 KM + JOIN RATING STATS
        // ==========================================
        // $geoNear must be the first pipeline stage. Unlike find() + $near,
        // an aggregation pipeline lets us $lookup each place's review
        // stats and $sort by a combined score afterwards.

        const places = await Place.aggregate([

            {
                $geoNear: {
                    near: {
                        type: 'Point',
                        coordinates: [longitude, latitude]
                    },
                    distanceField: 'distanceMeters',
                    maxDistance: NEARBY_RADIUS_METERS,
                    spherical: true,
                    query: {
                        approvalStatus: 'approved',
                        subscriptionStatus: 'active',
                        subscriptionExpiresAt: { $gt: new Date() }
                    }
                }
            },

            // ---- review stats (average rating + count) ----
            {
                $lookup: {
                    from: 'reviews',
                    let: { placeId: '$_id' },
                    pipeline: [
                        { $match: { $expr: { $eq: ['$place', '$$placeId'] } } },
                        {
                            $group: {
                                _id: null,
                                averageRating: { $avg: '$rating' },
                                reviewsCount: { $sum: 1 }
                            }
                        }
                    ],
                    as: 'reviewStats'
                }
            },
            {
                $addFields: {
                    averageRating: {
                        $ifNull: [{ $arrayElemAt: ['$reviewStats.averageRating', 0] }, 0]
                    },
                    reviewsCount: {
                        $ifNull: [{ $arrayElemAt: ['$reviewStats.reviewsCount', 0] }, 0]
                    }
                }
            },

            // ---- combined "recommended" score ----
            {
                $addFields: {
                    recommendedScore: {
                        $add: [
                            {
                                $multiply: [
                                    DISTANCE_WEIGHT,
                                    { $subtract: [1, { $divide: ['$distanceMeters', NEARBY_RADIUS_METERS] }] }
                                ]
                            },
                            {
                                $multiply: [
                                    RATING_WEIGHT,
                                    { $divide: ['$averageRating', 5] }
                                ]
                            }
                        ]
                    }
                }
            },

            {
                $sort: { recommendedScore: -1 }
            },

            // ---- populate category / district / owner (aggregation form) ----
            {
                $lookup: {
                    from: 'categories',
                    localField: 'category',
                    foreignField: '_id',
                    as: 'category'
                }
            },
            { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },

            {
                $lookup: {
                    from: 'districts',
                    localField: 'district',
                    foreignField: '_id',
                    as: 'district'
                }
            },
            { $unwind: { path: '$district', preserveNullAndEmptyArrays: true } },

            {
                $lookup: {
                    from: 'users',
                    localField: 'owner',
                    foreignField: '_id',
                    as: 'owner'
                }
            },
            { $unwind: { path: '$owner', preserveNullAndEmptyArrays: true } },

            {
                $lookup: {
                    from: 'features',
                    localField: 'features',
                    foreignField: '_id',
                    as: 'features'
                }
            },

            {
                $project: {
                    placeName: 1,
                    description: 1,
                    governorate: 1,
                    city: 1,
                    address: 1,
                    businessPhones: 1,
                    socialMedia: 1,
                    openingTime: 1,
                    closingTime: 1,
                    isOpen24h: 1,
                    location: 1,
                    menuImages: 1,
                    approvalStatus: 1,
                    subscriptionStatus: 1,
                    'category._id': 1,
                    'category.name': 1,
                    'district._id': 1,
                    'district.name': 1,
                    'district.cityName': 1,
                    'owner._id': 1,
                    'owner.fullName': 1,
                    averageRating: { $round: ['$averageRating', 1] },
                    reviewsCount: 1,
                    recommendedScore: { $round: ['$recommendedScore', 4] },
                    distanceMeters: { $round: ['$distanceMeters', 0] },
                    distanceKm: { $round: [{ $divide: ['$distanceMeters', 1000] }, 2] }
                }
            }
        ]);


        // ==========================================
        // RESPONSE
        // ==========================================

        res.status(200).json({

            message:
                'Suggested places retrieved successfully',

            radiusMeters:
                NEARBY_RADIUS_METERS,

            radiusKm:
                NEARBY_RADIUS_METERS / 1000,

            userLocation: {

                type: 'Point',

                coordinates: [
                    longitude,
                    latitude
                ]
            },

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
// ADMIN - GET ALL PLACES
// ==========================================

exports.getAllPlacesForAdmin = async (
    req,
    res,
    next
) => {

    try {

        const places =
            await Place.find()

                .populate(
                    'owner',
                    'fullName email'
                )

                .populate(
                    'category',
                    'name'
                )

                .populate(
                    'district',
                    'name cityName'
                )
                .populate('features', 'name');



        res.status(200).json(
            places
        );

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
//
// Admin sends:
//
// {
//     "subscriptionDuration": 30
// }
//
// Result:
// - approvalStatus = approved
// - subscriptionStatus = active
// - subscriptionStartDate = now
// - subscriptionExpiresAt = start + duration

exports.approvePlace = async (
    req,
    res,
    next
) => {

    try {

        if (
            !isValidObjectId(
                req.params.id
            )
        ) {

            const error =
                new Error(
                    'Invalid place id'
                );

            error.statusCode = 400;

            throw error;
        }


        // ==========================================
        // ADMIN SUBSCRIPTION DURATION
        // ==========================================

        const duration =
            Number(
                req.body.subscriptionDuration
            );


        if (
            !Number.isInteger(duration) ||
            duration <= 0
        ) {

            const error =
                new Error(
                    'Subscription duration must be a positive number of days'
                );

            error.statusCode = 422;

            throw error;
        }


        // ==========================================
        // FIND PLACE
        // ==========================================

        const place =
            await Place.findById(
                req.params.id
            );


        if (!place) {

            const error =
                new Error(
                    'Place not found'
                );

            error.statusCode = 404;

            throw error;
        }


        // ==========================================
        // VALIDATE PLACE LOCATION
        // ==========================================

        if (
            !place.location ||
            place.location.type !== 'Point' ||
            !Array.isArray(
                place.location.coordinates
            ) ||
            place.location.coordinates.length !== 2
        ) {

            const error =
                new Error(
                    'Place location is required before approval'
                );

            error.statusCode = 422;

            throw error;
        }


        const now = new Date();


        // ==========================================
        // APPROVE PLACE
        // ==========================================

        place.approvalStatus =
            'approved';


        // Admin decides duration.
        place.subscriptionDuration =
            duration;


        // Subscription starts when
        // Admin approves the place.
        place.subscriptionStartDate =
            now;


        place.subscriptionStatus =
            'active';
        // Optional: the admin can choose the subscription plan
        // (its features) while approving the place.
        if (req.body.subscriptionPlanId) {

            if (
                !isValidObjectId(
                    req.body.subscriptionPlanId
                ) ||
                !(await SubscriptionPlan.exists({
                    _id: req.body.subscriptionPlanId
                }))
            ) {

                const error =
                    new Error(
                        'Subscription plan not found'
                    );

                error.statusCode = 404;

                throw error;
            }

        place.subscriptionPlan =
                req.body.subscriptionPlanId;
        }

        // Place model pre-save hook calculates
        // subscriptionExpiresAt.
        await place.save();


        // ==========================================
        // FIND NEARBY EXPLORERS
        // ==========================================

        const nearbyExplorers =
            await User.find({

                role: 'explorer',

                status: 'active',

                location: {

                    $near: {

                        $geometry: {

                            type: 'Point',

                            coordinates:
                                place.location
                                    .coordinates
                        },

                        $maxDistance:
                            NEARBY_RADIUS_METERS
                    }
                }
            });


        // ==========================================
        // SEND NOTIFICATIONS
        // ==========================================

        for (
            const explorer
            of nearbyExplorers
        ) {

            try {

                await Notification.create({

                    user:
                        explorer._id,

                    title:
                        'New place near you',

                    body:
                        `${place.placeName} is now available near you.`,

                    type:
                        'new_place',

                    isRead:
                        false
                });


                if (explorer.fcmToken) {

                    try {

                        await sendPushNotification({

                            fcmToken:
                                explorer.fcmToken,

                            title:
                                'New place near you',

                            body:
                                `${place.placeName} is now available near you.`,

                            data: {

                                type:
                                    'new_place',

                                placeId:
                                    place._id.toString()
                            }
                        });

                    } catch (pushError) {

                        console.log(
                            'Push notification failed:',
                            pushError.message
                        );
                    }
                }

            } catch (
            notificationError
            ) {

                console.log(
                    'Notification creation failed:',
                    notificationError.message
                );
            }
        }


        // ==========================================
        // RESPONSE
        // ==========================================

        res.status(200).json({

            message:
                'Place approved and subscription activated successfully',

            place,

            notificationsSent:
                nearbyExplorers.length
        });

    } catch (err) {

        if (
            err.name ===
            'ValidationError'
        ) {

            err.statusCode = 422;
        }

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// ADMIN - REJECT PLACE
// ==========================================

exports.rejectPlace = async (
    req,
    res,
    next
) => {

    try {

        if (
            !isValidObjectId(
                req.params.id
            )
        ) {

            const error =
                new Error(
                    'Invalid place id'
                );

            error.statusCode = 400;

            throw error;
        }


        const place =
            await Place.findByIdAndUpdate(

                req.params.id,

                {
                    approvalStatus:
                        'rejected',

                    subscriptionStatus:
                        'cancelled'
                },

                {
                    new: true,

                    runValidators: true
                }
            );


        if (!place) {

            const error =
                new Error(
                    'Place not found'
                );

            error.statusCode = 404;

            throw error;
        }


        res.status(200).json({

            message:
                'Place rejected successfully',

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
// OWNER - DELETE MY PLACE
// ==========================================

exports.deleteMyPlace = async (
    req,
    res,
    next
) => {

    try {

        if (
            !isValidObjectId(
                req.params.id
            )
        ) {

            const error =
                new Error(
                    'Invalid place id'
                );

            error.statusCode = 400;

            throw error;
        }


        const place =
            await Place.findOne({

                _id: req.params.id,

                owner: req.userId
            });


        if (!place) {

            const error =
                new Error(
                    'Place not found or you are not the owner'
                );

            error.statusCode = 404;

            throw error;
        }


        // ==========================================
        // DELETE DEPENDENT IMAGES
        // ==========================================

        await cascadeDeletePlaceImages(
            place._id
        );


        // ==========================================
        // DELETE PLACE
        // ==========================================

        await Place.findByIdAndDelete(
            place._id
        );


        res.status(200).json({

            message:
                'Your place has been deleted successfully'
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

exports.deletePlace = async (
    req,
    res,
    next
) => {

    try {

        if (
            !isValidObjectId(
                req.params.id
            )
        ) {

            const error =
                new Error(
                    'Invalid place id'
                );

            error.statusCode = 400;

            throw error;
        }


        const place =
            await Place.findById(
                req.params.id
            );


        if (!place) {

            const error =
                new Error(
                    'Place not found'
                );

            error.statusCode = 404;

            throw error;
        }


        // ==========================================
        // DELETE DEPENDENT IMAGES
        // ==========================================

        await cascadeDeletePlaceImages(
            place._id
        );


        // ==========================================
        // DELETE PLACE
        // ==========================================

        await Place.findByIdAndDelete(
            place._id
        );


        res.status(200).json({

            message:
                'Place deleted successfully'
        });

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};