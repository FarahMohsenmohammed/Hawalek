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


// ==========================================
// EXPLORER
// ==========================================

// Get reply
router.get(
    '/review/:reviewId',
    getReplyByReview
);


// ==========================================
// OWNER
// ==========================================

// Create reply
router.post(
    '/',
    isAuth,
    authorize('owner'),
    createReply
);

// Update reply
router.patch(
    '/:id',
    isAuth,
    authorize('owner'),
    updateReply
);

// Delete reply
router.delete(
    '/:id',
    isAuth,
    authorize('owner'),
    deleteReply
);


// ==========================================
// LIKE
// ==========================================

router.post(
    '/:id/like',
    isAuth,
    likeReply
);

module.exports = router;