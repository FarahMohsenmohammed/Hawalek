const express = require('express');
const router = express.Router();

const {
    getSettings,
    updateSettings
} = require('../controllers/settingsController');

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

router.get(
    '/',
    isAuth,
    authorize('admin'),
    getSettings
);

router.patch(
    '/',
    isAuth,
    authorize('admin'),
    updateSettings
);

module.exports = router;