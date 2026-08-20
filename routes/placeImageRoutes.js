const express = require('express');
const router = express.Router();

const {
    addPlaceImage,
    getImagesByMenuImage,
    deletePlaceImage
} = require('../controllers/placeImageController');

const createUpload = require('../config/cloudinary');
const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

const placeUpload = createUpload('place-images');


// Add place image
// authorize() is a cheap defense-in-depth check (rejects non-owner/admin
// roles before touching the DB); the controller still separately verifies
// the caller actually owns the specific place behind the target menuImage.
router.post(
    '/',
    isAuth,
    authorize('owner', 'admin'),
    placeUpload.single('image'),
    addPlaceImage
);


// Get images by menu image (public read)
router.get(
    '/menu/:menuImageId',
    getImagesByMenuImage
);


// Delete place image
router.delete(
    '/:id',
    isAuth,
    authorize('owner', 'admin'),
    deletePlaceImage
);

module.exports = router;