const express = require('express');

const router = express.Router();

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

const {
    getMyNotifications,
    markAsRead,
    sendToExplorer,
    broadcastToExplorers,
    sendToAdmins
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


// ==========================================
// OWNER - SEND MESSAGES
// ==========================================

// Owner sends a message to one specific explorer
router.post(
    '/owner/send-to-explorer/:explorerId',
    isAuth,
    authorize('owner'),
    sendToExplorer
);

// Owner sends a message to all explorers
router.post(
    '/owner/broadcast-to-explorers',
    isAuth,
    authorize('owner'),
    broadcastToExplorers
);

// Owner sends a message to admins
router.post(
    '/owner/send-to-admin',
    isAuth,
    authorize('owner'),
    sendToAdmins
);

module.exports = router;