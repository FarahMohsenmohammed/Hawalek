const express = require('express');
const router = express.Router();

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

const {
    addInterest,
    getMyInterests,
    removeInterest
} = require('../controllers/userInterestController');

/**
 * @swagger
 * tags:
 *   name: UserInterests
 *   description: Explorer's category interests (used for personalization)
 */

/**
 * @swagger
 * /user-interests:
 *   post:
 *     summary: Add a category to my interests (Explorer only)
 *     tags: [UserInterests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [category]
 *             properties:
 *               category:
 *                 type: string
 *                 example: 6a79b3957b79679ff7e0beec
 *     responses:
 *       201:
 *         description: Interest added successfully
 *       404:
 *         description: Category not found
 *       409:
 *         description: Category already added to interests
 */
router.post('/', isAuth, authorize('explorer'), addInterest);

/**
 * @swagger
 * /user-interests:
 *   get:
 *     summary: Get my interests (Explorer only)
 *     tags: [UserInterests]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of my interest categories
 */
router.get('/', isAuth, authorize('explorer'), getMyInterests);

/**
 * @swagger
 * /user-interests/{categoryId}:
 *   delete:
 *     summary: Remove a category from my interests (Explorer only)
 *     tags: [UserInterests]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: categoryId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Interest removed successfully
 *       404:
 *         description: Interest not found
 */
router.delete('/:categoryId', isAuth, authorize('explorer'), removeInterest);

module.exports = router;