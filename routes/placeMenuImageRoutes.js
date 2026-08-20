const express = require('express');
const router = express.Router();

const createUpload = require('../config/cloudinary');

const {
    addMenuImage,
    getMenuImagesByPlace,
    deleteMenuImage
} = require('../controllers/placeMenuImageController');

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

const menuUpload = createUpload('place-menu-images');


// Add menu image
// authorize() is a cheap defense-in-depth check (rejects non-owner/admin
// roles before touching the DB); the controller still separately verifies
// the caller actually owns the specific place in req.body.place.
router.post(
    '/',
    isAuth,
    authorize('owner', 'admin'),
    menuUpload.single('image'),
    addMenuImage
);


// Get menu images by place (public read)
router.get(
    '/place/:placeId',
    getMenuImagesByPlace
);


// Delete menu image
router.delete(
    '/:id',
    isAuth,
    authorize('owner', 'admin'),
    deleteMenuImage
);

module.exports = router;