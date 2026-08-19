const express = require('express');
const router = express.Router();

const createUpload = require('../config/cloudinary');

const {
    addMenuImage,
    getMenuImagesByPlace,
    deleteMenuImage
} = require('../controllers/placeMenuImageController');

const isAuth = require('../middleware/isAuth');

const menuUpload = createUpload('place-menu-images');


// Add menu image
router.post(
    '/',
    isAuth,
    menuUpload.single('image'),
    addMenuImage
);


// Get menu images by place
router.get(
    '/place/:placeId',
    getMenuImagesByPlace
);


// Delete menu image
router.delete(
    '/:id',
    isAuth,
    deleteMenuImage
);

module.exports = router;