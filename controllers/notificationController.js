const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendPushNotification } = require('../Services/notificationService');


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


// ==========================================
// OWNER - SEND MESSAGE TO ONE EXPLORER
// ==========================================

exports.sendToExplorer = async (req, res, next) => {
    try {

        const { explorerId } = req.params;
        const { title, message } = req.body;

        if (!message) {
            const error = new Error('Message text is required.');
            error.statusCode = 422;
            throw error;
        }

        const explorer = await User.findOne({
            _id: explorerId,
            role: 'explorer'
        });

        if (!explorer) {
            const error = new Error('Explorer not found.');
            error.statusCode = 404;
            throw error;
        }

        const notificationTitle = title || 'رسالة من صاحب المكان';

        const notification = await Notification.create({
            user: explorer._id,
            sender: req.userId,
            title: notificationTitle,
            body: message,
            type: 'owner_message'
        });

        if (explorer.fcmToken) {
            try {
                await sendPushNotification({
                    fcmToken: explorer.fcmToken,
                    title: notificationTitle,
                    body: message,
                    data: {
                        type: 'owner_message',
                        notificationId: notification._id.toString()
                    }
                });
            } catch (pushError) {
                console.log('Push notification failed:', pushError.message);
            }
        }

        res.status(201).json({
            message: 'Message sent successfully.',
            notification
        });

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// OWNER - BROADCAST MESSAGE TO ALL EXPLORERS
// ==========================================

exports.broadcastToExplorers = async (req, res, next) => {
    try {

        const { title, message } = req.body;

        if (!message) {
            const error = new Error('Message text is required.');
            error.statusCode = 422;
            throw error;
        }

        const explorers = await User.find({
            role: 'explorer',
            status: 'active'
        }).select('_id fcmToken');

        if (!explorers.length) {
            return res.status(200).json({
                message: 'No explorers found.',
                notifiedCount: 0
            });
        }

        const notificationTitle = title || 'رسالة من صاحب المكان';

        const notificationDocs = explorers.map(explorer => ({
            user: explorer._id,
            sender: req.userId,
            title: notificationTitle,
            body: message,
            type: 'owner_message'
        }));

        await Notification.insertMany(notificationDocs);

        // بعت الـ push لكل اللي عندهم fcmToken، من غير ما فشل واحد يوقف الباقي
        await Promise.allSettled(
            explorers
                .filter(explorer => explorer.fcmToken)
                .map(explorer =>
                    sendPushNotification({
                        fcmToken: explorer.fcmToken,
                        title: notificationTitle,
                        body: message,
                        data: { type: 'owner_message' }
                    })
                )
        );

        res.status(201).json({
            message: 'Message broadcasted to all explorers successfully.',
            notifiedCount: explorers.length
        });

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// OWNER - SEND MESSAGE TO ADMINS
// ==========================================

exports.sendToAdmins = async (req, res, next) => {
    try {

        const { title, message } = req.body;

        if (!message) {
            const error = new Error('Message text is required.');
            error.statusCode = 422;
            throw error;
        }

        const admins = await User.find({
            role: 'admin',
            status: 'active'
        }).select('_id fcmToken');

        if (!admins.length) {
            return res.status(200).json({
                message: 'No admins found.',
                notifiedCount: 0
            });
        }

        const notificationTitle = title || 'رسالة من صاحب مكان';

        const notificationDocs = admins.map(admin => ({
            user: admin._id,
            sender: req.userId,
            title: notificationTitle,
            body: message,
            type: 'owner_message'
        }));

        await Notification.insertMany(notificationDocs);

        await Promise.allSettled(
            admins
                .filter(admin => admin.fcmToken)
                .map(admin =>
                    sendPushNotification({
                        fcmToken: admin.fcmToken,
                        title: notificationTitle,
                        body: message,
                        data: { type: 'owner_message' }
                    })
                )
        );

        res.status(201).json({
            message: 'Message sent to admins successfully.',
            notifiedCount: admins.length
        });

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};