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

/**
 * @swagger
 * tags:
 *   name: PlaceMenuImages
 *   description: Menu images/pages belonging to a place
 */

/**
 * @swagger
 * /menu-images:
 *   post:
 *     summary: Add a menu image to a place (Owner of the place, or Admin)
 *     tags: [PlaceMenuImages]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [place, image]
 *             properties:
 *               place:
 *                 type: string
 *                 description: Place ID
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Menu image added successfully
 *       403:
 *         description: Access denied - owner or admin only
 */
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

/**
 * @swagger
 * /menu-images/place/{placeId}:
 *   get:
 *     summary: Get all menu images for a place (public read)
 *     tags: [PlaceMenuImages]
 *     parameters:
 *       - in: path
 *         name: placeId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of menu images for this place
 */
router.get('/place/:placeId', getMenuImagesByPlace);

/**
 * @swagger
 * /menu-images/{id}:
 *   delete:
 *     summary: Delete a menu image (Owner of the place, or Admin)
 *     tags: [PlaceMenuImages]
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
 *         description: Menu image deleted successfully
 *       403:
 *         description: Access denied - owner or admin only
 *       404:
 *         description: Menu image not found
 */
router.delete(
    '/:id',
    isAuth,
    authorize('owner', 'admin'),
    deleteMenuImage
);

module.exports = router;