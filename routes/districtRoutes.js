const express = require('express');
const router = express.Router();

const { createDistrict, getDistricts } = require('../controllers/districtController');

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

router.get('/', getDistricts);

// Creating a district was previously unauthenticated - anyone could spam
// the districts collection. Locked down to admins, matching the category
// routes' pattern. Change 'admin' to whatever role should own reference
// data like this in your app if admin isn't right.
router.post(
    '/',
    isAuth,
    authorize('admin'),
    createDistrict
);

module.exports = router;