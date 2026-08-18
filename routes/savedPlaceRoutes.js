const express = require('express');
const router = express.Router();

const {
    savePlace,
    getMySavedPlaces,
    removeSavedPlace
} = require('../controllers/savedPlaceController');

const isAuth = require('../middleware/isAuth');

// Save a place
router.post(
    '/:placeId',
    isAuth,
    savePlace
);

// Get my saved places
router.get(
    '/',
    isAuth,
    getMySavedPlaces
);

// Remove saved place
router.delete(
    '/:placeId',
    isAuth,
    removeSavedPlace
);

module.exports = router;