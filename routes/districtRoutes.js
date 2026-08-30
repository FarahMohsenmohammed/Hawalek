const express = require('express');
const router = express.Router();

const { createDistrict, getDistricts } = require('../controllers/districtController');

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

/**
 * @swagger
 * tags:
 *   name: Districts
 *   description: Districts within a city (e.g. El Fashn, Al Hamra). Read-only reference data - no delete endpoint, since Places hold a required reference to a district.
 */

/**
 * @swagger
 * /districts:
 *   get:
 *     summary: Get all districts
 *     tags: [Districts]
 *     responses:
 *       200:
 *         description: List of all districts
 */
router.get('/', getDistricts);

/**
 * @swagger
 * /districts:
 *   post:
 *     summary: Create a new district (Admin only)
 *     tags: [Districts]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, cityName]
 *             properties:
 *               name:
 *                 type: string
 *                 example: EL Fashn
 *               cityName:
 *                 type: string
 *                 example: Beni Suef
 *     responses:
 *       201:
 *         description: District created successfully
 *       403:
 *         description: Access denied - admin only
 *       409:
 *         description: District already exists in this city
 */
// Creating a district was previously unauthenticated - anyone could spam
// the districts collection. Locked down to admins, matching the category
// routes' pattern. Change 'admin' to whatever role should own reference
// data like this in your app if admin isn't right.
router.post(
    '/',
    isAuth,
    authorize('admin'),
    createDistrict
);

module.exports = router;