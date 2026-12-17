const express = require('express');
const router = express.Router();

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

const {
    createPlaceInteraction
} = require('../controllers/placeInteractionController');

/**
 * @swagger
 * tags:
 *   name: Place Interactions
 *   description: Track Explorer interactions with Places
 */

/**
 * @swagger
 * /place-interactions/{placeId}:
 *   post:
 *     summary: Track an interaction with a Place
 *     description: Records a Call Click, Direction Click, or Social Media Open.
 *     tags: [Place Interactions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: placeId
 *         required: true
 *         schema:
 *           type: string
 *           example: 675a12345678901234567890
 *         description: Place ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - eventType
 *             properties:
 *               eventType:
 *                 type: string
 *                 enum:
 *                   - call_click
 *                   - direction_click
 *                   - social_media_open
 *                 example: call_click
 *     responses:
 *       201:
 *         description: Place interaction tracked successfully.
 *       400:
 *         description: Invalid Place ID or event type.
 *       401:
 *         description: Not authenticated.
 *       403:
 *         description: Access denied. Explorer only.
 *       404:
 *         description: Place not found or unavailable.
 *       500:
 *         description: Internal server error.
 */

router.post(
    '/:placeId',
    isAuth,
    authorize('explorer'),
    createPlaceInteraction
);

module.exports = router;