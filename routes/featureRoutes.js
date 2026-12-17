const express = require('express');
const router = express.Router();

const {
    createFeature,
    getFeatures,
    updateFeature,
    deleteFeature
} = require('../controllers/featureController');

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

/**
 * @swagger
 * tags:
 *   name: Features
 *   description: Place features and amenities (Wi-Fi, Parking, Kids Area, ...)
 */

/**
 * @swagger
 * /features:
 *   get:
 *     summary: Get all place features (used by the filter screen and the owner place form)
 *     tags: [Features]
 *     responses:
 *       200:
 *         description: List of all features
 */
router.get('/', getFeatures);

/**
 * @swagger
 * /features:
 *   post:
 *     summary: Create a new feature (Admin only)
 *     tags: [Features]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *                 example: Wi-Fi
 *     responses:
 *       201:
 *         description: Feature created successfully
 *       409:
 *         description: Feature already exists
 *       422:
 *         description: Validation error
 *       403:
 *         description: Access denied - admin only
 */
router.post('/', isAuth, authorize('admin'), createFeature);

/**
 * @swagger
 * /features/{id}:
 *   patch:
 *     summary: Rename a feature (Admin only)
 *     tags: [Features]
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
 *             properties:
 *               name:
 *                 type: string
 *                 example: Free Wi-Fi
 *     responses:
 *       200:
 *         description: Feature updated successfully
 *       404:
 *         description: Feature not found
 *       409:
 *         description: Feature already exists
 */
router.patch('/:id', isAuth, authorize('admin'), updateFeature);

/**
 * @swagger
 * /features/{id}:
 *   delete:
 *     summary: Delete a feature (Admin only). Blocked while any place uses it.
 *     tags: [Features]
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
 *         description: Feature deleted successfully
 *       404:
 *         description: Feature not found
 *       409:
 *         description: Feature is assigned to places
 */
router.delete('/:id', isAuth, authorize('admin'), deleteFeature);

module.exports = router;