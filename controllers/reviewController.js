const Review = require('../models/Review');
const Place = require('../models/Place');
const Visit = require('../models/Visit');
const Notification = require('../models/Notification');
const User = require('../models/User');
const AdminReportAlert = require('../models/AdminReportAlert');

const {
    sendPushNotification
} = require('../services/notificationService');


// ==========================================
// EXPLORER
// ==========================================

// ==========================================
// CREATE REVIEW
// ==========================================

exports.createReview = async (req, res, next) => {
    try {

        const {
            place,
            rating,
            comment,
            tags
        } = req.body;


        // ==========================================
        // VALIDATE PLACE ID
        // ==========================================

        if (!place) {
            const error = new Error(
                'Place is required.'
            );

            error.statusCode = 422;
            throw error;
        }


        // ==========================================
        // CHECK PLACE
        // ==========================================

        const existingPlace = await Place.findOne({
            _id: place,
            approvalStatus: 'approved',
            subscriptionStatus: 'active',
            subscriptionExpiresAt: {
                $gt: new Date()
            }
        });

        if (!existingPlace) {
            const error = new Error(
                'Place not found or unavailable.'
            );

            error.statusCode = 404;
            throw error;
        }


        // ==========================================
        // CHECK IF USER ALREADY REVIEWED THIS PLACE
        // ==========================================

        const existingReview = await Review.findOne({
            user: req.userId,
            place: place
        });

        if (existingReview) {
            const error = new Error(
                'You have already reviewed this place.'
            );

            error.statusCode = 409;
            throw error;
        }


        // ==========================================
        // CHECK VISIT
        // ==========================================

        const visit = await Visit.findOne({
            user: req.userId,
            place: place,

            // Visit must be successfully completed
            status: 'completed',

            // User must stay at least 30 minutes
            durationMinutes: {
                $gte: 30
            },

            // Last verified location must be within 30 meters
            distanceMeters: {
                $lte: 30
            }
        }).sort({
            exitedAt: -1
        });


        if (!visit) {
            const error = new Error(
                'You must complete a visit of at least 30 minutes within 30 meters of the place before reviewing it.'
            );

            error.statusCode = 403;
            throw error;
        }


        // ==========================================
        // CREATE REVIEW
        // ==========================================

        const review = await Review.create({
            place,
            user: req.userId,
            rating,
            comment,
            tags
        });


        res.status(201).json({
            message: 'Review created successfully.',
            review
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
// GET REVIEWS BY PLACE
// ==========================================

exports.getReviewsByPlace = async (req, res, next) => {
    try {

        const reviews = await Review.find({
            place: req.params.placeId
        })
            .populate(
                'user',
                'fullName profilePicture'
            )
            .sort({
                createdAt: -1
            });

        res.status(200).json(reviews);

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// GET MY REVIEWS
// ==========================================

exports.getMyReviews = async (req, res, next) => {
    try {

        const reviews = await Review.find({
            user: req.userId
        })
            .populate(
                'place',
                'placeName'
            )
            .sort({
                createdAt: -1
            });

        res.status(200).json(reviews);

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// UPDATE MY REVIEW
// ==========================================

exports.updateReview = async (req, res, next) => {
    try {

        const review = await Review.findOne({
            _id: req.params.id,
            user: req.userId
        });

        if (!review) {
            const error = new Error(
                'Review not found.'
            );

            error.statusCode = 404;
            throw error;
        }


        const {
            rating,
            comment,
            tags
        } = req.body;


        if (rating !== undefined) {
            review.rating = rating;
        }

        if (comment !== undefined) {
            review.comment = comment;
        }

        if (tags !== undefined) {
            review.tags = tags;
        }


        await review.save();


        res.status(200).json({
            message: 'Review updated successfully.',
            review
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
// LIKE REVIEW
// ==========================================

exports.likeReview = async (req, res, next) => {
    try {

        const review = await Review.findById(
            req.params.id
        );

        if (!review) {
            const error = new Error(
                'Review not found.'
            );

            error.statusCode = 404;
            throw error;
        }


        // User cannot like own review
        if (
            review.user.toString() ===
            req.userId.toString()
        ) {
            const error = new Error(
                'You cannot like your own review.'
            );

            error.statusCode = 400;
            throw error;
        }


        // Check if already liked
        const alreadyLiked =
            review.likedBy.some(
                userId =>
                    userId.toString() ===
                    req.userId.toString()
            );


        if (alreadyLiked) {
            const error = new Error(
                'Review already liked.'
            );

            error.statusCode = 409;
            throw error;
        }


        review.likedBy.push(
            req.userId
        );

        review.helpfulCount =
            review.likedBy.length;


        await review.save();


        // ==========================================
        // REVIEW OWNER
        // ==========================================

        const reviewOwner =
            await User.findById(
                review.user
            );


        // ==========================================
        // DATABASE NOTIFICATION
        // ==========================================

        await Notification.create({
            user: review.user,

            title:
                'Your review was liked',

            body:
                'Someone liked your review.',

            type:
                'review_liked'
        });


        // ==========================================
        // PUSH NOTIFICATION
        // ==========================================

        if (
            reviewOwner &&
            reviewOwner.fcmToken
        ) {

            try {

                await sendPushNotification({
                    fcmToken:
                        reviewOwner.fcmToken,

                    title:
                        'Your review was liked',

                    body:
                        'Someone liked your review.',

                    data: {
                        type:
                            'review_liked',

                        reviewId:
                            review._id.toString()
                    }
                });

            } catch (pushError) {

                console.log(
                    'Push notification failed:',
                    pushError.message
                );
            }
        }


        res.status(200).json({
            message:
                'Review liked successfully.',

            helpfulCount:
                review.helpfulCount
        });


    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// DELETE MY REVIEW
// ==========================================

exports.deleteReview = async (req, res, next) => {
    try {

        const review =
            await Review.findOneAndDelete({
                _id: req.params.id,
                user: req.userId
            });


        if (!review) {
            const error = new Error(
                'Review not found.'
            );

            error.statusCode = 404;
            throw error;
        }


        res.status(200).json({
            message:
                'Review deleted successfully.'
        });


    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// OWNER - REPORT REVIEW
// ==========================================

exports.reportReview = async (req, res, next) => {
    try {

        const {
            reason,
            description
        } = req.body;


        if (!reason) {
            const error = new Error(
                'Reason is required.'
            );

            error.statusCode = 422;
            throw error;
        }


        const review =
            await Review.findById(
                req.params.id
            );


        if (!review) {
            const error = new Error(
                'Review not found.'
            );

            error.statusCode = 404;
            throw error;
        }


        // ==========================================
        // CHECK PLACE OWNER
        // ==========================================

        const place =
            await Place.findById(
                review.place
            );


        if (
            !place ||
            place.owner.toString() !==
            req.userId.toString()
        ) {

            const error = new Error(
                'You can only report reviews on your own place.'
            );

            error.statusCode = 403;
            throw error;
        }


        // ==========================================
        // CHECK DUPLICATE PENDING REPORT
        // ==========================================

        const existingPendingReport =
            await AdminReportAlert.findOne({
                targetType: 'review',
                targetId: review._id,
                reporter: req.userId,
                status: 'pending'
            });


        if (existingPendingReport) {

            const error = new Error(
                'You already reported this review and it is still pending review.'
            );

            error.statusCode = 409;
            throw error;
        }


        // ==========================================
        // CREATE ADMIN ALERT
        // ==========================================

        const alert =
            await AdminReportAlert.create({

                reporter:
                    req.userId,

                alertType:
                    'review_flagged',

                targetType:
                    'review',

                targetId:
                    review._id,

                title:
                    `Review reported on "${place.placeName}"`,

                description,

                reason
            });


        res.status(201).json({

            message:
                'Review reported successfully. An admin will review it.',

            alert
        });


    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};