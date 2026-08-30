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

/**
 * @swagger
 * tags:
 *   name: PlaceImages
 *   description: Individual images belonging to a menu image entry
 */

/**
 * @swagger
 * /place-images:
 *   post:
 *     summary: Add an image to a menu image entry (Owner of the place, or Admin)
 *     tags: [PlaceImages]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [menuImage, image]
 *             properties:
 *               menuImage:
 *                 type: string
 *                 description: PlaceMenuImage ID this image belongs to
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Place image added successfully
 *       403:
 *         description: Access denied - owner or admin only
 */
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

/**
 * @swagger
 * /place-images/menu/{menuImageId}:
 *   get:
 *     summary: Get all images for a menu image entry (public read)
 *     tags: [PlaceImages]
 *     parameters:
 *       - in: path
 *         name: menuImageId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of images for this menu image entry
 */
router.get('/menu/:menuImageId', getImagesByMenuImage);

/**
 * @swagger
 * /place-images/{id}:
 *   delete:
 *     summary: Delete a place image (Owner of the place, or Admin)
 *     tags: [PlaceImages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Place image deleted successfully
 *       403:
 *         description: Access denied - owner or admin only
 *       404:
 *         description: Place image not found
 */
router.delete(
    '/:id',
    isAuth,
    authorize('owner', 'admin'),
    deletePlaceImage
);

module.exports = router;