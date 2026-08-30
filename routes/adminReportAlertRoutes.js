const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

const express = require('express');
const router = express.Router();
const {
    createAlert, getAllAlerts, assignToMe, resolveAlert
} = require('../controllers/adminReportAlertController');

/**
 * @swagger
 * tags:
 *   name: AdminReportAlerts
 *   description: Moderation queue - place approvals pending review and user/review reports
 */

/**
 * @swagger
 * /admin-alerts:
 *   post:
 *     summary: File a report/alert (any authenticated user)
 *     tags: [AdminReportAlerts]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [alertType, targetType, targetId, title]
 *             properties:
 *               alertType:
 *                 type: string
 *                 enum: [place_pending, user_flagged, review_flagged]
 *               targetType:
 *                 type: string
 *                 enum: [place, user, review]
 *               targetId:
 *                 type: string
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               reason:
 *                 type: string
 *     responses:
 *       201:
 *         description: Alert created successfully
 */
router.post('/', isAuth, createAlert);

/**
 * @swagger
 * /admin-alerts:
 *   get:
 *     summary: Get all alerts/reports (Admin only)
 *     tags: [AdminReportAlerts]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of all alerts, newest first
 *       403:
 *         description: Access denied - admin only
 */
router.get('/', isAuth, authorize('admin'), getAllAlerts);

/**
 * @swagger
 * /admin-alerts/{id}/assign:
 *   patch:
 *     summary: Assign an alert to myself (Admin only)
 *     tags: [AdminReportAlerts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Alert assigned to me
 *       403:
 *         description: Access denied - admin only
 */
router.patch('/:id/assign', isAuth, authorize('admin'), assignToMe);

/**
 * @swagger
 * /admin-alerts/{id}/resolve:
 *   patch:
 *     summary: Resolve an alert - approve/reject a place or suspend a user (Admin only)
 *     tags: [AdminReportAlerts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [action]
 *             properties:
 *               action:
 *                 type: string
 *                 enum: [approve, reject, suspend, dismiss]
 *     responses:
 *       200:
 *         description: Alert resolved
 *       404:
 *         description: Alert not found
 *       403:
 *         description: Access denied - admin only
 */
router.patch('/:id/resolve', isAuth, authorize('admin'), resolveAlert);

module.exports = router;