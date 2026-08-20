const Review = require('../models/Review');
const Place = require('../models/Place');
const Visit = require('../models/Visit');
const Notification = require('../models/Notification');
const User = require('../models/User');
const ReviewReply = require('../models/ReviewReply');
const AdminReportAlert = require('../models/AdminReportAlert');

const {
    sendPushNotification
} = require('../Services/notificationService');





// ==========================================
// EXPLORER
// ==========================================

// Create review
exports.createReview = async (req, res, next) => {
    try {
        const {
            place,
            rating,
            comment,
            tags
        } = req.body;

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
                'Place not found or unavailable'
            );

            error.statusCode = 404;
            throw error;
        }


        // ==========================================
        // CHECK VISIT
        // ==========================================

        const visit = await Visit.findOne({
            user: req.userId,
            place: place,

            // Visit must be completed
            status: 'completed',

            // User must stay at least 30 minutes
            durationMinutes: {
                $gte: 30
            }
        });

        if (!visit) {
            const error = new Error(
                'You must stay at this place for at least 30 minutes before reviewing it.'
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
            message: 'Review created successfully',
            review
        });

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};

// Get reviews of a place
exports.getReviewsByPlace = async (req, res, next) => {
    try {
        const reviews = await Review.find({
            place: req.params.placeId
        })
            .populate('user', 'fullName profilePicture')
            .sort({ createdAt: -1 });

        res.status(200).json(reviews);

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// Get my reviews
exports.getMyReviews = async (req, res, next) => {
    try {
        const reviews = await Review.find({
            user: req.userId
        })
            .populate('place', 'placeName')
            .sort({ createdAt: -1 });

        res.status(200).json(reviews);

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// Update my review
exports.updateReview = async (req, res, next) => {
    try {
        const review = await Review.findOne({
            _id: req.params.id,
            user: req.userId
        });

        if (!review) {
            const error = new Error('Review not found');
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
            message: 'Review updated successfully',
            review
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};
exports.likeReview = async (req, res, next) => {
    try {
        const review = await Review.findById(req.params.id);

        if (!review) {
            const error = new Error('Review not found');
            error.statusCode = 404;
            throw error;
        }

        // User cannot like his own review
        if (review.user.toString() === req.userId) {
            const error = new Error(
                'You cannot like your own review'
            );
            error.statusCode = 400;
            throw error;
        }

        // Check if already liked
        const alreadyLiked = review.likedBy.some(
            userId => userId.toString() === req.userId
        );

        if (alreadyLiked) {
            const error = new Error(
                'Review already liked'
            );
            error.statusCode = 409;
            throw error;
        }

        review.likedBy.push(req.userId);
        review.helpfulCount = review.likedBy.length;

        await review.save();

        // Get review owner
        const reviewOwner = await User.findById(review.user);

        // Save notification in database
        await Notification.create({
            user: review.user,
            title: 'Your review was liked',
            body: 'Someone liked your review.',
            type: 'review_liked'
        });

        // Send push notification
        if (reviewOwner && reviewOwner.fcmToken) {
            await sendPushNotification({
                fcmToken: reviewOwner.fcmToken,
                title: 'Your review was liked',
                body: 'Someone liked your review.',
                data: {
                    type: 'review_liked',
                    reviewId: review._id.toString()
                }
            });
        }

        res.status(200).json({
            message: 'Review liked successfully',
            helpfulCount: review.helpfulCount
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};

// Delete my review
exports.deleteReview = async (req, res, next) => {
    try {
        const review = await Review.findOneAndDelete({
            _id: req.params.id,
            user: req.userId
        });

        if (!review) {
            const error = new Error('Review not found');
            error.statusCode = 404;
            throw error;
        }

        res.status(200).json({
            message: 'Review deleted successfully'
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// ==========================================
// OWNER - REPORT A REVIEW
// ==========================================

// Owner يعمل ريبورت على ريفيو اتعمل على مكانه، وده بيوصل للأدمن كـ AdminReportAlert
exports.reportReview = async (req, res, next) => {
    try {
        const {
            reason,
            description
        } = req.body;

        if (!reason) {
            const error = new Error('Reason is required.');
            error.statusCode = 422;
            throw error;
        }

        const review = await Review.findById(req.params.id);

        if (!review) {
            const error = new Error('Review not found');
            error.statusCode = 404;
            throw error;
        }

        // لازم يكون المكان بتاع الـ owner ده فعلاً
        const place = await Place.findById(review.place);

        if (!place || place.owner.toString() !== req.userId) {
            const error = new Error(
                'You can only report reviews on your own place'
            );
            error.statusCode = 403;
            throw error;
        }

        // منع تكرار نفس الريبورت وهو لسه pending
        const existingPendingReport = await AdminReportAlert.findOne({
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

        const alert = await AdminReportAlert.create({
            reporter: req.userId,
            alertType: 'review_flagged',
            targetType: 'review',
            targetId: review._id,
            title: `Review reported on "${place.placeName}"`,
            description,
            reason
        });

        res.status(201).json({
            message: 'Review reported successfully. An admin will review it.',
            alert
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};

