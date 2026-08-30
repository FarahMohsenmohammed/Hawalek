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

/**
 * @swagger
 * tags:
 *   name: Notifications
 *   description: In-app notifications and owner-to-explorer/admin messaging
 */

/**
 * @swagger
 * /notifications:
 *   get:
 *     summary: Get my notifications
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of notifications for the logged-in user, newest first
 */
router.get('/', isAuth, getMyNotifications);

/**
 * @swagger
 * /notifications/{id}/read:
 *   patch:
 *     summary: Mark a notification as read
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Notification ID
 *     responses:
 *       200:
 *         description: Notification marked as read
 *       404:
 *         description: Notification not found
 */
router.patch('/:id/read', isAuth, markAsRead);

/**
 * @swagger
 * /notifications/owner/send-to-explorer/{explorerId}:
 *   post:
 *     summary: Owner sends a message to one specific explorer (Owner only)
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: explorerId
 *         required: true
 *         schema:
 *           type: string
 *         description: Target explorer's user ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, body]
 *             properties:
 *               title:
 *                 type: string
 *                 example: Special offer just for you
 *               body:
 *                 type: string
 *                 example: 20% off your next visit to Cafe Beni
 *     responses:
 *       201:
 *         description: Message sent successfully
 *       403:
 *         description: Access denied - owner only
 */
router.post(
    '/owner/send-to-explorer/:explorerId',
    isAuth,
    authorize('owner'),
    sendToExplorer
);

/**
 * @swagger
 * /notifications/owner/broadcast-to-explorers:
 *   post:
 *     summary: Owner sends a message to all explorers (Owner only)
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, body]
 *             properties:
 *               title:
 *                 type: string
 *                 example: New menu items available!
 *               body:
 *                 type: string
 *                 example: Come check out our new seasonal menu
 *     responses:
 *       201:
 *         description: Broadcast sent successfully
 *       403:
 *         description: Access denied - owner only
 */
router.post(
    '/owner/broadcast-to-explorers',
    isAuth,
    authorize('owner'),
    broadcastToExplorers
);

/**
 * @swagger
 * /notifications/owner/send-to-admin:
 *   post:
 *     summary: Owner sends a message to admins (Owner only)
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, body]
 *             properties:
 *               title:
 *                 type: string
 *                 example: Question about my subscription
 *               body:
 *                 type: string
 *                 example: I need help renewing my place's subscription
 *     responses:
 *       201:
 *         description: Message sent successfully
 *       403:
 *         description: Access denied - owner only
 */
router.post(
    '/owner/send-to-admin',
    isAuth,
    authorize('owner'),
    sendToAdmins
);

module.exports = router;