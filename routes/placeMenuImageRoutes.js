const express = require('express');
const router = express.Router();
const createUpload = require('../config/cloudinary');
const { addMenuImage, getMenuImagesByPlace } = require('../controllers/placeMenuImageController');
const isAuth = require('../middleware/isAuth');
const menuUpload = createUpload('place-menu-images');
router.post('/', isAuth, menuUpload.single('image'), addMenuImage);
router.get('/place/:placeId', getMenuImagesByPlace);

module.exports = router;