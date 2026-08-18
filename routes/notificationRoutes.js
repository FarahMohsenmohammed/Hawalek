const express = require('express');

const router = express.Router();

const isAuth = require('../middleware/isAuth');

const {
    getMyNotifications,
    markAsRead
} = require('../controllers/notificationController');


// Get my notifications
router.get(
    '/',
    isAuth,
    getMyNotifications
);


// Mark notification as read
router.patch(
    '/:id/read',
    isAuth,
    markAsRead
);

module.exports = router;