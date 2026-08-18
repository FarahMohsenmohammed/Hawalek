const express = require('express');

const router = express.Router();

const {
    createReview,
    getReviewsByPlace,
    getMyReviews,
    updateReview,
    deleteReview,
    likeReview
} = require('../controllers/reviewController');

const isAuth = require('../middleware/isAuth');


// ==========================================
// PUBLIC
// ==========================================

// Get reviews of a place
router.get(
    '/place/:placeId',
    getReviewsByPlace
);


// ==========================================
// EXPLORER
// ==========================================

// Get my reviews
router.get(
    '/my',
    isAuth,
    getMyReviews
);

// Create review
router.post(
    '/',
    isAuth,
    createReview
);

// Update my review
router.patch(
    '/:id',
    isAuth,
    updateReview
);

// Delete my review
router.delete(
    '/:id',
    isAuth,
    deleteReview
);

// Like review
router.post(
    '/:id/like',
    isAuth,
    likeReview
);

module.exports = router;