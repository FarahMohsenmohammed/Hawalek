const express = require('express');
const router = express.Router();

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

const {
    addInterest,
    getMyInterests,
    removeInterest
} = require('../controllers/userInterestController');


router.post(
    '/',
    isAuth,
    authorize('explorer'),
    addInterest
);


router.get(
    '/',
    isAuth,
    authorize('explorer'),
    getMyInterests
);


router.delete(
    '/:categoryId',
    isAuth,
    authorize('explorer'),

    removeInterest
);


module.exports = router;