const express = require('express');
const router = express.Router();

const {
    savePlace,
    getMySavedPlaces,
    removeSavedPlace
} = require('../controllers/savedPlaceController');

const isAuth = require('../middleware/isAuth');

/**
 * @swagger
 * tags:
 *   name: SavedPlaces
 *   description: Explorer's favorite/saved places
 */

/**
 * @swagger
 * /saved-places/{placeId}:
 *   post:
 *     summary: Save a place to my favorites
 *     tags: [SavedPlaces]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: placeId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       201:
 *         description: Place saved successfully
 *       404:
 *         description: Place not found
 *       409:
 *         description: Place already saved
 */
router.post('/:placeId', isAuth, savePlace);

/**
 * @swagger
 * /saved-places:
 *   get:
 *     summary: Get my saved places
 *     tags: [SavedPlaces]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of my saved places, newest first
 */
router.get('/', isAuth, getMySavedPlaces);

/**
 * @swagger
 * /saved-places/{placeId}:
 *   delete:
 *     summary: Remove a place from my favorites
 *     tags: [SavedPlaces]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: placeId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Place removed from saved places
 *       404:
 *         description: Saved place not found
 */
router.delete('/:placeId', isAuth, removeSavedPlace);

module.exports = router;