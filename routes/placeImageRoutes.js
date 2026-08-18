const express = require('express');
const router = express.Router();
const { addPlaceImage, getImagesByMenuImage } = require('../controllers/placeImageController');
const createUpload = require('../config/cloudinary');
const isAuth = require('../middleware/isAuth');
const placeUpload = createUpload('place-images');

router.post('/', addPlaceImage);
router.get('/menu/:menuImageId', getImagesByMenuImage);

router.post('/', isAuth, placeUpload.single('image'), addPlaceImage);

module.exports = router;