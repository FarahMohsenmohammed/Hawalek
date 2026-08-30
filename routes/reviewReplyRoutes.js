const express = require('express');
const router = express.Router();

const {
    createReply,
    getReplyByReview,
    updateReply,
    deleteReply,
    likeReply
} = require('../controllers/reviewReplyController');

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

/**
 * @swagger
 * tags:
 *   name: ReviewReplies
 *   description: Owner replies to explorer reviews
 */

// ==========================================
// EXPLORER
// ==========================================

/**
 * @swagger
 * /review-replies/review/{reviewId}:
 *   get:
 *     summary: Get the reply to a review (public)
 *     tags: [ReviewReplies]
 *     parameters:
 *       - in: path
 *         name: reviewId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: The reply, or null if none exists
 */
router.get('/review/:reviewId', getReplyByReview);

// ==========================================
// OWNER
// ==========================================

/**
 * @swagger
 * /review-replies:
 *   post:
 *     summary: Reply to a review on my place (Owner only, one reply per review)
 *     tags: [ReviewReplies]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [review, replyText]
 *             properties:
 *               review:
 *                 type: string
 *               replyText:
 *                 type: string
 *                 example: Thanks for visiting!
 *     responses:
 *       201:
 *         description: Reply created successfully
 *       403:
 *         description: You can only reply to reviews of your own place
 *       409:
 *         description: This review already has a reply
 */
router.post('/', isAuth, authorize('owner'), createReply);

/**
 * @swagger
 * /review-replies/{id}:
 *   patch:
 *     summary: Update my reply (Owner only)
 *     tags: [ReviewReplies]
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
 *               replyText:
 *                 type: string
 *     responses:
 *       200:
 *         description: Reply updated successfully
 *       404:
 *         description: Reply not found
 */
router.patch('/:id', isAuth, authorize('owner'), updateReply);

/**
 * @swagger
 * /review-replies/{id}:
 *   delete:
 *     summary: Delete my reply (Owner only)
 *     tags: [ReviewReplies]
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
 *         description: Reply deleted successfully
 *       404:
 *         description: Reply not found
 */
router.delete('/:id', isAuth, authorize('owner'), deleteReply);

// ==========================================
// LIKE
// ==========================================

/**
 * @swagger
 * /review-replies/{id}/like:
 *   post:
 *     summary: Like a reply (cannot like your own)
 *     tags: [ReviewReplies]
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
 *         description: Reply liked successfully
 *       400:
 *         description: You cannot like your own reply
 *       409:
 *         description: Reply already liked
 */
router.post('/:id/like', isAuth, likeReply);

module.exports = router;