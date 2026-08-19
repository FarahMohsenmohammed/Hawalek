const express = require('express');
const router = express.Router();

const {
    addPlaceImage,
    getImagesByMenuImage,
    deletePlaceImage
} = require('../controllers/placeImageController');

const createUpload = require('../config/cloudinary');
const isAuth = require('../middleware/isAuth');

const placeUpload = createUpload('place-images');


// Add place image
router.post(
    '/',
    isAuth,
    placeUpload.single('image'),
    addPlaceImage
);


// Get images by menu image
router.get(
    '/menu/:menuImageId',
    getImagesByMenuImage
);


// Delete place image
router.delete(
    '/:id',
    isAuth,
    deletePlaceImage
);

module.exports = router;