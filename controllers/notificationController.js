const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendPushNotification } = require('../services/notificationService');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const MAX_TITLE_LENGTH = 150;
const MAX_MESSAGE_LENGTH = 1000;

const validateMessagePayload = (rawTitle, rawMessage) => {

    const message = (rawMessage || '').trim();
    const title = (rawTitle || '').trim();

    if (!message) {
        const error = new Error('Message text is required.');
        error.statusCode = 422;
        throw error;
    }

    if (message.length > MAX_MESSAGE_LENGTH) {
        const error = new Error(`Message is too long (max ${MAX_MESSAGE_LENGTH} characters).`);
        error.statusCode = 422;
        throw error;
    }

    if (title.length > MAX_TITLE_LENGTH) {
        const error = new Error(`Title is too long (max ${MAX_TITLE_LENGTH} characters).`);
        error.statusCode = 422;
        throw error;
    }

    return { title, message };
};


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

        if (!isValidObjectId(req.params.id)) {
            const error = new Error('Invalid notification id.');
            error.statusCode = 400;
            throw error;
        }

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
// NOTE: this endpoint must be protected by isAuth + authorize('owner')
// at the route level - it does not check req.userRole itself.

exports.sendToExplorer = async (req, res, next) => {
    try {

        const { explorerId } = req.params;

        if (!isValidObjectId(explorerId)) {
            const error = new Error('Invalid explorer id.');
            error.statusCode = 400;
            throw error;
        }

        const { title, message } = validateMessagePayload(req.body.title, req.body.message);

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
// NOTE: this endpoint must be protected by isAuth + authorize('owner')
// at the route level, and should sit behind a rate limiter (e.g. a few
// broadcasts per owner per day) since it fans out to every explorer.

exports.broadcastToExplorers = async (req, res, next) => {
    try {

        const { title, message } = validateMessagePayload(req.body.title, req.body.message);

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

        // Batch inserts/pushes so a very large audience doesn't hold the
        // request open (and doesn't send thousands of concurrent push
        // requests at once). For large-scale deployments, move this to a
        // background job/queue instead of doing it inline in the request.
        const BATCH_SIZE = 500;

        for (let i = 0; i < notificationDocs.length; i += BATCH_SIZE) {
            await Notification.insertMany(notificationDocs.slice(i, i + BATCH_SIZE));
        }

        const explorersWithToken = explorers.filter(explorer => explorer.fcmToken);

        for (let i = 0; i < explorersWithToken.length; i += BATCH_SIZE) {

            const batch = explorersWithToken.slice(i, i + BATCH_SIZE);

            // لا تخلي فشل واحد يوقف الباقي
            await Promise.allSettled(
                batch.map(explorer =>
                    sendPushNotification({
                        fcmToken: explorer.fcmToken,
                        title: notificationTitle,
                        body: message,
                        data: { type: 'owner_message' }
                    })
                )
            );
        }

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
// NOTE: this endpoint must be protected by isAuth + authorize('owner')
// at the route level.

exports.sendToAdmins = async (req, res, next) => {
    try {

        const { title, message } = validateMessagePayload(req.body.title, req.body.message);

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