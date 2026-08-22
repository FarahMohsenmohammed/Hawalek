const ReviewReply = require('../models/ReviewReply');
const Review = require('../models/Review');
const Place = require('../models/Place');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendPushNotification } = require('../services/notificationService');

// ==========================================
// OWNER
// ==========================================

// Owner replies to a review
exports.createReply = async (req, res, next) => {
    try {
        const {
            review,
            replyText
        } = req.body;

        // Find review
        const existingReview = await Review.findById(review);

        if (!existingReview) {
            const error = new Error('Review not found');
            error.statusCode = 404;
            throw error;
        }

        // Find place
        const place = await Place.findById(
            existingReview.place
        );

        if (!place) {
            const error = new Error('Place not found');
            error.statusCode = 404;
            throw error;
        }

        // Make sure owner owns this place
        if (place.owner.toString() !== req.userId) {
            const error = new Error(
                'You can only reply to reviews of your own place'
            );

            error.statusCode = 403;
            throw error;
        }

        // Prevent multiple replies
        const existingReply = await ReviewReply.findOne({
            review
        });

        if (existingReply) {
            const error = new Error(
                'This review already has a reply'
            );

            error.statusCode = 409;
            throw error;
        }

        const reply = await ReviewReply.create({
            review,
            owner: req.userId,
            replyText
        });

        res.status(201).json({
            message: 'Reply created successfully',
            reply
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// ==========================================
// EXPLORER
// ==========================================

// Get reply of a review
exports.getReplyByReview = async (req, res, next) => {
    try {
        const reply = await ReviewReply.findOne({
            review: req.params.reviewId
        })
            .populate(
                'owner',
                'fullName profilePicture'
            );

        res.status(200).json(reply);

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// ==========================================
// OWNER
// ==========================================

// Update reply
exports.updateReply = async (req, res, next) => {
    try {
        const reply = await ReviewReply.findOne({
            _id: req.params.id,
            owner: req.userId
        });

        if (!reply) {
            const error = new Error('Reply not found');
            error.statusCode = 404;
            throw error;
        }

        const {
            replyText
        } = req.body;

        if (replyText !== undefined) {
            reply.replyText = replyText;
        }

        await reply.save();

        res.status(200).json({
            message: 'Reply updated successfully',
            reply
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// Delete reply
exports.deleteReply = async (req, res, next) => {
    try {
        const reply = await ReviewReply.findOneAndDelete({
            _id: req.params.id,
            owner: req.userId
        });

        if (!reply) {
            const error = new Error('Reply not found');
            error.statusCode = 404;
            throw error;
        }

        res.status(200).json({
            message: 'Reply deleted successfully'
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// ==========================================
// LIKE REPLY
// ==========================================

exports.likeReply = async (req, res, next) => {
    try {
        const reply = await ReviewReply.findById(req.params.id);

        if (!reply) {
            const error = new Error('Reply not found');
            error.statusCode = 404;
            throw error;
        }

        // Owner cannot like his own reply
        if (reply.owner.toString() === req.userId) {
            const error = new Error(
                'You cannot like your own reply'
            );
            error.statusCode = 400;
            throw error;
        }

        // Check if already liked
        const alreadyLiked = reply.likedBy.some(
            userId => userId.toString() === req.userId
        );

        if (alreadyLiked) {
            const error = new Error(
                'Reply already liked'
            );
            error.statusCode = 409;
            throw error;
        }

        reply.likedBy.push(req.userId);

        await reply.save();

        // Get reply owner
        const replyOwner = await User.findById(reply.owner);

        // Save notification in database
        await Notification.create({
            user: reply.owner,
            title: 'Your reply was liked',
            body: 'Someone liked your reply.',
            type: 'reply_liked'
        });

        // Send push notification
        if (replyOwner && replyOwner.fcmToken) {
            await sendPushNotification({
                fcmToken: replyOwner.fcmToken,
                title: 'Your reply was liked',
                body: 'Someone liked your reply.',
                data: {
                    type: 'reply_liked',
                    replyId: reply._id.toString()
                }
            });
        }

        res.status(200).json({
            message: 'Reply liked successfully',
            likesCount: reply.likedBy.length
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};