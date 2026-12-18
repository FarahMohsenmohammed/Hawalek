const express = require('express');
const router = express.Router();

const isAuth = require('../middleware/isAuth');

const {
    getMyProfile,
    updateMyProfile,
    updateFcmToken,
    updateLocation
} = require('../controllers/userController');

/**
 * @swagger
 * tags:
 *   name: Users
 *   description: Logged-in user's own profile, location, and FCM token
 */

/**
 * @swagger
 * /users/me:
 *   get:
 *     summary: Get my profile
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current user's profile
 *       404:
 *         description: User not found
 */
router.get('/me', isAuth, getMyProfile);

/**
 * @swagger
 * /users/me:
 *   patch:
 *     summary: Update my profile (name, phone numbers, home city)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               fullName:
 *                 type: string
 *                 example: Ahmed Mostafa
 *               phoneNumbers:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["01012345678"]
 *               district:
 *                 type: string
 *                 nullable: true
 *                 description: >
 *                   Id of the district where I live. Its city is my registered
 *                   home city. Send null to remove it.
 *                 example: 6a79b3df7b79679ff7e0beee
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *       404:
 *         description: User not found, or district not found
 *       422:
 *         description: district is not a valid district id
 */
router.patch('/me', isAuth, updateMyProfile);

/**
 * @swagger
 * /users/fcm-token:
 *   patch:
 *     summary: Update Firebase Cloud Messaging token (for push notifications)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fcmToken]
 *             properties:
 *               fcmToken:
 *                 type: string
 *                 example: "eXaMpLeFcMtOkEn123..."
 *     responses:
 *       200:
 *         description: FCM token updated successfully
 *       422:
 *         description: A valid FCM token string is required
 */
router.patch('/fcm-token', isAuth, updateFcmToken);

/**
 * @swagger
 * /users/location:
 *   patch:
 *     summary: Update my current GPS location
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [latitude, longitude]
 *             properties:
 *               latitude:
 *                 type: number
 *                 example: 29.0661
 *               longitude:
 *                 type: number
 *                 example: 31.0994
 *     responses:
 *       200:
 *         description: Location updated successfully
 *       422:
 *         description: Latitude and longitude are required or invalid
 */
router.patch('/location', isAuth, updateLocation);

module.exports = router;