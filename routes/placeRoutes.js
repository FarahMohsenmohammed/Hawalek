const express = require('express');

const router = express.Router();

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

const {
    createPlace,
    getMyPlaces,
    getMyPlaceById,
    getMyPlaceFullDetails,
    updatePlace,
    getOwnerDashboard,
    getPlaces,
    getNearbyPlaces,
    getPlaceById,
    getAllPlacesForAdmin,
    approvePlace,
    rejectPlace,
    deletePlace,
    deleteMyPlace
} = require('../controllers/placeController');


// ==========================================
// EXPLORER / PUBLIC
// ==========================================

// Get all approved places
router.get(
    '/',
    getPlaces
);


// Get nearby places
router.get(
    '/nearby',
    isAuth,
    authorize('explorer'),
    getNearbyPlaces
);


// ==========================================
// OWNER
// ==========================================

// Create place
router.post(
    '/owner',
    isAuth,
    authorize('owner'),
    createPlace
);


// Get my places
router.get(
    '/owner/my-places',
    isAuth,
    authorize('owner'),
    getMyPlaces
);

router.get(
    '/owner/dashboard',
    isAuth,
    authorize('owner'),
    getOwnerDashboard
);
// Get one of my places (place data only)
router.get(
    '/owner/my-places/:id',
    isAuth,
    authorize('owner'),
    getMyPlaceById
);


// Get one of my places with everything: menu images, place images,
// and review stats, all in one response.
router.get(
    '/owner/my-places/:id/full',
    isAuth,
    authorize('owner'),
    getMyPlaceFullDetails
);


// Update my place
router.patch(
    '/owner/:id',
    isAuth,
    authorize('owner'),
    updatePlace
);


// Delete my place
router.delete(
    '/owner/:id',
    isAuth,
    authorize('owner'),
    deleteMyPlace
);


// ==========================================
// ADMIN
// ==========================================

// Get all places
router.get(
    '/admin/all',
    isAuth,
    authorize('admin'),
    getAllPlacesForAdmin
);


// Approve place
router.patch(
    '/admin/:id/approve',
    isAuth,
    authorize('admin'),
    approvePlace
);


// Reject place
router.patch(
    '/admin/:id/reject',
    isAuth,
    authorize('admin'),
    rejectPlace
);


// Admin deletes any place
router.delete(
    '/admin/:id',
    isAuth,
    authorize('admin'),
    deletePlace
);


// ==========================================
// PUBLIC - PLACE BY ID
// ==========================================
// NOTE: this must stay LAST - it's a catch-all ':id' pattern that would
// otherwise swallow routes like '/nearby' or '/owner/...' if moved above
// them.

router.get(
    '/:id',
    getPlaceById
);


module.exports = router;