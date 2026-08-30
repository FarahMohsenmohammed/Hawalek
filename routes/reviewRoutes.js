const express = require('express');
const router = express.Router();

const {
    createReview,
    getReviewsByPlace,
    getMyReviews,
    updateReview,
    deleteReview,
    likeReview,
    reportReview
} = require('../controllers/reviewController');

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

/**
 * @swagger
 * tags:
 *   name: Reviews
 *   description: Explorer reviews of places, requires a completed 30-min visit within 30m
 */

// ==========================================
// PUBLIC
// ==========================================

/**
 * @swagger
 * /reviews/place/{placeId}:
 *   get:
 *     summary: Get all reviews for a place (public)
 *     tags: [Reviews]
 *     parameters:
 *       - in: path
 *         name: placeId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of reviews for this place
 */
router.get('/place/:placeId', getReviewsByPlace);

// ==========================================
// EXPLORER
// ==========================================

/**
 * @swagger
 * /reviews/my:
 *   get:
 *     summary: Get my own reviews
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of reviews written by me
 */
router.get('/my', isAuth, getMyReviews);

/**
 * @swagger
 * /reviews:
 *   post:
 *     summary: Create a review (requires a completed visit of 30+ minutes within 30m of the place)
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [place, rating]
 *             properties:
 *               place:
 *                 type: string
 *                 example: 6a92cb7c1f98e4b08c8cbe9a
 *               rating:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 5
 *                 example: 5
 *               comment:
 *                 type: string
 *                 example: Amazing coffee!
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["Great food", "Fast delivery"]
 *     responses:
 *       201:
 *         description: Review created successfully
 *       403:
 *         description: You must complete a qualifying visit before reviewing
 *       409:
 *         description: You have already reviewed this place
 */
router.post('/', isAuth, createReview);

/**
 * @swagger
 * /reviews/{id}:
 *   patch:
 *     summary: Update my own review
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               rating:
 *                 type: integer
 *               comment:
 *                 type: string
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Review updated successfully
 *       404:
 *         description: Review not found
 */
router.patch('/:id', isAuth, updateReview);

/**
 * @swagger
 * /reviews/{id}:
 *   delete:
 *     summary: Delete my own review
 *     tags: [Reviews]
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
 *         description: Review deleted successfully
 *       404:
 *         description: Review not found
 */
router.delete('/:id', isAuth, deleteReview);

/**
 * @swagger
 * /reviews/{id}/like:
 *   post:
 *     summary: Like a review (cannot like your own)
 *     tags: [Reviews]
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
 *         description: Review liked successfully
 *       400:
 *         description: You cannot like your own review
 *       409:
 *         description: Review already liked
 */
router.post('/:id/like', isAuth, likeReview);

// ==========================================
// OWNER
// ==========================================

/**
 * @swagger
 * /reviews/{id}/report:
 *   post:
 *     summary: Owner reports a review on their own place (Owner only)
 *     tags: [Reviews]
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
 *             required: [reason]
 *             properties:
 *               reason:
 *                 type: string
 *                 example: fake review
 *               description:
 *                 type: string
 *                 example: This review appears to be fake, no matching visit
 *     responses:
 *       201:
 *         description: Review reported successfully
 *       403:
 *         description: You can only report reviews on your own place
 *       409:
 *         description: You already reported this review and it is still pending
 */
router.post('/:id/report', isAuth, authorize('owner'), reportReview);

module.exports = router;