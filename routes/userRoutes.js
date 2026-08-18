const express = require('express');
const router = express.Router();

const isAuth = require('../middleware/isAuth');

const {
    getMyProfile,
    updateMyProfile,
    updateFcmToken,
    updateLocation
} = require('../controllers/userController');


// Get my profile
router.get('/me', isAuth, getMyProfile);

// Update my profile
router.patch('/me', isAuth, updateMyProfile);

router.patch(
    '/fcm-token',
    isAuth,
    updateFcmToken
);
router.patch(
    '/location',
    isAuth,
    updateLocation
)

module.exports = router;