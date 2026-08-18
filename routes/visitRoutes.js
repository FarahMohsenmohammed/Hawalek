const express = require('express');

const router = express.Router();

const isAuth = require('../middleware/isAuth');

const {
    checkIn,
    updateVisitLocation,
    checkOut,
    getMyVisits
} = require('../controllers/visitController');


// ==========================================
// USER VISITS
// ==========================================


// Start visit
router.post(
    '/check-in',
    isAuth,
    checkIn
);


// Update user's GPS while visiting
router.post(
    '/update-location',
    isAuth,
    updateVisitLocation
);


// End visit
router.post(
    '/check-out',
    isAuth,
    checkOut
);


// Get my visits
router.get(
    '/my-visits',
    isAuth,
    getMyVisits
);


module.exports = router;