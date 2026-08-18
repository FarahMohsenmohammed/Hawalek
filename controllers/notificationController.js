const Notification = require('../models/Notification');


// ==========================================
// GET MY NOTIFICATIONS
// ==========================================

exports.getMyNotifications = async (req, res, next) => {
    try {

        const notifications = await Notification.find({
            user: req.userId
        })
            .sort({ createdAt: -1 });

        res.status(200).json(notifications);

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// MARK AS READ
// ==========================================

exports.markAsRead = async (req, res, next) => {
    try {

        const notification = await Notification.findOneAndUpdate(
            {
                _id: req.params.id,
                user: req.userId
            },
            {
                isRead: true
            },
            {
                new: true
            }
        );

        if (!notification) {
            const error = new Error('Notification not found');
            error.statusCode = 404;
            throw error;
        }

        res.status(200).json(notification);

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};