const express = require('express');
const router = express.Router();

const isAuth = require('../middleware/isAuth');

const {
    checkIn,
    updateVisitLocation,
    checkOut,
    getMyVisits
} = require('../controllers/visitController');

/**
 * @swagger
 * tags:
 *   name: Visits
 *   description: GPS-verified visits - the gateway to being allowed to write a review
 */

/**
 * @swagger
 * /visits/check-in:
 *   post:
 *     summary: Start a visit (must be within 30m of the place)
 *     tags: [Visits]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [placeId, latitude, longitude]
 *             properties:
 *               placeId:
 *                 type: string
 *               latitude:
 *                 type: number
 *                 example: 29.0661
 *               longitude:
 *                 type: number
 *                 example: 31.0994
 *     responses:
 *       201:
 *         description: Visit started successfully
 *       403:
 *         description: You are too far from the place to check in
 *       409:
 *         description: You already have an active visit, or already visited this place
 */
router.post('/check-in', isAuth, checkIn);

/**
 * @swagger
 * /visits/update-location:
 *   post:
 *     summary: Update my GPS location during an active visit
 *     tags: [Visits]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [placeId, latitude, longitude]
 *             properties:
 *               placeId:
 *                 type: string
 *               latitude:
 *                 type: number
 *               longitude:
 *                 type: number
 *     responses:
 *       200:
 *         description: Location updated; visit cancelled automatically if outside 30m
 *       404:
 *         description: No active visit found
 */
router.post('/update-location', isAuth, updateVisitLocation);

/**
 * @swagger
 * /visits/check-out:
 *   post:
 *     summary: End the active visit
 *     tags: [Visits]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [placeId, latitude, longitude]
 *             properties:
 *               placeId:
 *                 type: string
 *               latitude:
 *                 type: number
 *               longitude:
 *                 type: number
 *     responses:
 *       200:
 *         description: Visit completed or cancelled depending on duration/distance
 *       404:
 *         description: No active visit found
 */
router.post('/check-out', isAuth, checkOut);

/**
 * @swagger
 * /visits/my-visits:
 *   get:
 *     summary: Get my visit history
 *     tags: [Visits]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of my visits, newest first
 */
router.get('/my-visits', isAuth, getMyVisits);

module.exports = router;