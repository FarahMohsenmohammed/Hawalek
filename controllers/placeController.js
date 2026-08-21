const mongoose = require('mongoose');

const Place = require('../models/Place');
const User = require('../models/User');
const Notification = require('../models/Notification');
const Review = require('../models/Review');
const PlaceMenuImage = require('../models/PlaceMenuImage');
const PlaceImage = require('../models/PlaceImage');
const Settings = require('../models/Settings');
const cloudinary = require('cloudinary').v2;

const {
    sendPushNotification
} = require('../services/notificationService');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

// Fields that materially change what an admin approved. If an owner edits
// any of these on an already-approved place, the place must go back to
// 'pending' - otherwise an owner could swap out an approved listing for
// something completely different without any re-review.
const APPROVAL_SENSITIVE_FIELDS = [
    'category',
    'district',
    'placeName',
    'address',
    'location',
    'businessPhones'
];

const extractCloudinaryPublicId = (imageUrl) => {

    if (!imageUrl || !imageUrl.includes('/upload/')) {
        return null;
    }

    const afterUpload = imageUrl.split('/upload/')[1];

    if (!afterUpload) return null;

    return afterUpload
        .split('/')
        .slice(1)
        .join('/')
        .replace(/\.[^/.]+$/, '');
};

// Removes every PlaceMenuImage + PlaceImage attached to a place, and their
// Cloudinary assets, so deleting a place doesn't leave orphaned records
// and unused storage behind.
const cascadeDeletePlaceImages = async (placeId) => {

    const menuImages = await PlaceMenuImage.find({ place: placeId });
    const menuImageIds = menuImages.map(m => m._id);

    const placeImages = menuImageIds.length
        ? await PlaceImage.find({ menuImage: { $in: menuImageIds } })
        : [];

    const allImages = [...menuImages, ...placeImages];

    await Promise.allSettled(
        allImages.map(async (doc) => {
            const publicId = extractCloudinaryPublicId(doc.imageUrl);
            if (publicId) {
                try {
                    await cloudinary.uploader.destroy(publicId);
                } catch (cloudErr) {
                    console.log('Cloudinary cleanup failed:', cloudErr.message);
                }
            }
        })
    );

    if (menuImageIds.length) {
        await PlaceImage.deleteMany({ menuImage: { $in: menuImageIds } });
    }

    await PlaceMenuImage.deleteMany({ place: placeId });
};


// ==========================================
// OWNER - CREATE PLACE
// ==========================================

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

        if (category && !isValidObjectId(category)) {
            const error = new Error('Invalid category id');
            error.statusCode = 400;
            throw error;
        }

        if (district && !isValidObjectId(district)) {
            const error = new Error('Invalid district id');
            error.statusCode = 400;
            throw error;
        }

        // subscriptionStartDate / subscriptionExpiresAt are no longer set
        // here - the Place model's pre('save') hook computes
        // subscriptionExpiresAt automatically from subscriptionStartDate
        // (defaults to now) + subscriptionDuration, so there's a single
        // source of truth for that calculation.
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
            subscriptionStatus: 'active',

            // Admin must approve first
            approvalStatus: 'pending'
        });

        res.status(201).json({
            message: 'Place created successfully',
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
            .populate('district', 'name cityName');

        res.status(200).json(places);

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// Owner gets one of his own places - place data only. Images and review
// stats are separate concerns, fetched through their own endpoints (or
// through getMyPlaceFullDetails below if the caller wants everything at
// once).
exports.getMyPlaceById = async (req, res, next) => {
    try {

        if (!isValidObjectId(req.params.id)) {
            const error = new Error('Invalid place id');
            error.statusCode = 400;
            throw error;
        }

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


// Owner gets everything about one of his places in a single call: the
// place data, its menu images, its place images, and review stats scoped
// to that place. Separate from getMyPlaceById so callers can choose the
// lightweight place-only response or this combined one depending on what
// the screen actually needs.
exports.getMyPlaceFullDetails = async (req, res, next) => {
    try {

        if (!isValidObjectId(req.params.id)) {
            const error = new Error('Invalid place id');
            error.statusCode = 400;
            throw error;
        }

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

        const menuImages = await PlaceMenuImage.find({ place: place._id });

        const menuImageIds = menuImages.map(m => m._id);

        const placeImages = menuImageIds.length
            ? await PlaceImage.find({ menuImage: { $in: menuImageIds } })
            : [];

        const reviewStats = await Review.aggregate([
            {
                $match: { place: place._id }
            },
            {
                $group: {
                    _id: null,
                    totalReviews: { $sum: 1 },
                    averageRating: { $avg: '$rating' }
                }
            }
        ]);

        const totalReviews = reviewStats.length > 0 ? reviewStats[0].totalReviews : 0;

        const averageRating = reviewStats.length > 0
            ? Number(reviewStats[0].averageRating.toFixed(1))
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

exports.updatePlace = async (req, res, next) => {
    try {

        if (!isValidObjectId(req.params.id)) {
            const error = new Error('Invalid place id');
            error.statusCode = 400;
            throw error;
        }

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
            if (!isValidObjectId(category)) {
                const error = new Error('Invalid category id');
                error.statusCode = 400;
                throw error;
            }
            place.category = category;
        }

        if (district !== undefined) {
            if (!isValidObjectId(district)) {
                const error = new Error('Invalid district id');
                error.statusCode = 400;
                throw error;
            }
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

        // If anything the admin actually reviewed has changed on an
        // already-approved place, send it back to pending re-review.
        const touchedApprovalSensitiveField = APPROVAL_SENSITIVE_FIELDS
            .some(field => place.isModified(field));

        if (touchedApprovalSensitiveField && place.approvalStatus === 'approved') {
            place.approvalStatus = 'pending';
        }

        await place.save();

        res.status(200).json({
            message: 'Place updated successfully',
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
// A full summary of everything happening across every place the owner
// has, not just a flat total. Combines:
//  - overall totals (places / reviews / average rating)
//  - a per-place breakdown (each place's own review count + rating)
//  - counts of places by approval status (pending / approved / rejected / flagged)
//  - subscriptions that are already expired or expiring soon, so the owner
//    can act on renewals before a place goes dark
//
// The "expiring soon" window is admin-configurable (Settings model,
// subscriptionExpiryWarningDays) rather than a hardcoded number, so an
// admin can tune it from /settings without a code change.

exports.getOwnerDashboard = async (req, res, next) => {
    try {

        const places = await Place.find({
            owner: req.userId
        })
            .populate('category', 'name')
            .populate('district', 'name cityName');

        const { subscriptionExpiryWarningDays } = await Settings.getSingleton();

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
                subscriptionAlerts: {
                    expired: [],
                    expiringSoon: []
                },
                places: []
            });
        }

        const placeIds = places.map(place => place._id);

        // ==========================================
        // OVERALL REVIEW TOTALS (all places combined)
        // ==========================================

        const overallReviewStats = await Review.aggregate([
            {
                $match: {
                    place: { $in: placeIds }
                }
            },
            {
                $group: {
                    _id: null,
                    totalReviews: { $sum: 1 },
                    averageRating: { $avg: '$rating' }
                }
            }
        ]);

        const totalReviews =
            overallReviewStats.length > 0 ? overallReviewStats[0].totalReviews : 0;

        const averageRating =
            overallReviewStats.length > 0
                ? Number(overallReviewStats[0].averageRating.toFixed(1))
                : 0;

        // ==========================================
        // PER-PLACE REVIEW BREAKDOWN
        // ==========================================

        const reviewStatsByPlace = await Review.aggregate([
            {
                $match: {
                    place: { $in: placeIds }
                }
            },
            {
                $group: {
                    _id: '$place',
                    totalReviews: { $sum: 1 },
                    averageRating: { $avg: '$rating' }
                }
            }
        ]);

        const reviewStatsMap = new Map(
            reviewStatsByPlace.map(stat => [
                stat._id.toString(),
                {
                    totalReviews: stat.totalReviews,
                    averageRating: Number(stat.averageRating.toFixed(1))
                }
            ])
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

        for (const place of places) {
            if (Object.prototype.hasOwnProperty.call(approvalStatusCounts, place.approvalStatus)) {
                approvalStatusCounts[place.approvalStatus] += 1;
            }
        }

        // ==========================================
        // SUBSCRIPTION ALERTS
        // ==========================================

        const now = new Date();
        const warningThreshold = new Date(
            now.getTime() + subscriptionExpiryWarningDays * 24 * 60 * 60 * 1000
        );

        const expired = [];
        const expiringSoon = [];

        for (const place of places) {

            const expiresAt = place.subscriptionExpiresAt;
            if (!expiresAt) continue;

            const alertEntry = {
                placeId: place._id,
                placeName: place.placeName,
                subscriptionExpiresAt: expiresAt
            };

            if (expiresAt <= now) {
                expired.push(alertEntry);
            } else if (expiresAt <= warningThreshold) {
                expiringSoon.push({
                    ...alertEntry,
                    daysRemaining: Math.ceil((expiresAt - now) / (24 * 60 * 60 * 1000))
                });
            }
        }

        // ==========================================
        // ATTACH PER-PLACE STATS TO EACH PLACE
        // ==========================================

        const placesWithStats = places.map(place => {
            const stats = reviewStatsMap.get(place._id.toString()) || {
                totalReviews: 0,
                averageRating: 0
            };

            return {
                ...place.toObject(),
                reviewStats: stats
            };
        });

        res.status(200).json({
            totalPlaces: places.length,
            totalReviews,
            averageRating,
            approvalStatusCounts,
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
// EXPLORER / PUBLIC
// ==========================================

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

        if (category && isValidObjectId(category)) {
            filter.category = category;
        }

        if (district && isValidObjectId(district)) {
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


exports.getPlaceById = async (req, res, next) => {
    try {

        if (!isValidObjectId(req.params.id)) {
            const error = new Error('Invalid place id');
            error.statusCode = 400;
            throw error;
        }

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
                        coordinates: [longitude, latitude]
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

        if (!isValidObjectId(req.params.id)) {
            const error = new Error('Invalid place id');
            error.statusCode = 400;
            throw error;
        }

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

        for (const explorer of nearbyExplorers) {

            try {

                await Notification.create({
                    user: explorer._id,
                    title: 'New place near you',
                    body: `${place.placeName} is now available near you.`,
                    type: 'new_place',
                    isRead: false
                });

                if (explorer.fcmToken) {

                    try {

                        await sendPushNotification({
                            fcmToken: explorer.fcmToken,
                            title: 'New place near you',
                            body: `${place.placeName} is now available near you.`,
                            data: {
                                type: 'new_place',
                                placeId: place._id.toString()
                            }
                        });

                    } catch (pushError) {
                        console.log('Push notification failed:', pushError.message);
                    }
                }

            } catch (notificationError) {
                console.log('Notification creation failed:', notificationError.message);
            }
        }

        res.status(200).json({
            message: 'Place approved successfully',
            place,
            notificationsSent: nearbyExplorers.length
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

        if (!isValidObjectId(req.params.id)) {
            const error = new Error('Invalid place id');
            error.statusCode = 400;
            throw error;
        }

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
// OWNER - DELETE MY PLACE
// ==========================================

exports.deleteMyPlace = async (req, res, next) => {
    try {

        if (!isValidObjectId(req.params.id)) {
            const error = new Error('Invalid place id');
            error.statusCode = 400;
            throw error;
        }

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

        // Clean up dependent menu/place images (DB + Cloudinary) before
        // removing the place itself, so nothing is left orphaned.
        await cascadeDeletePlaceImages(place._id);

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

        if (!isValidObjectId(req.params.id)) {
            const error = new Error('Invalid place id');
            error.statusCode = 400;
            throw error;
        }

        const place = await Place.findById(req.params.id);

        if (!place) {
            const error = new Error('Place not found');
            error.statusCode = 404;
            throw error;
        }

        await cascadeDeletePlaceImages(place._id);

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