const express = require('express');

const router = express.Router();

const {
    addFavorite,
    getMyFavorites,
    removeFavorite
} = require('../controllers/favoritePlaceController');

const isAuth = require('../middleware/isAuth');

/**
 * @swagger
 * tags:
 *   name: FavoritePlaces
 *   description: Explorer's favorite places
 */

/**
 * @swagger
 * /favorite-places/{placeId}:
 *   post:
 *     summary: Add a place to my favorites
 *     tags: [FavoritePlaces]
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
 *         description: Place added to favorites successfully
 *       404:
 *         description: Place not found
 *       409:
 *         description: Place already in favorites
 */
router.post('/:placeId', isAuth, addFavorite);

/**
 * @swagger
 * /favorite-places:
 *   get:
 *     summary: Get my favorite places
 *     tags: [FavoritePlaces]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of my favorite places, newest first
 */
router.get('/', isAuth, getMyFavorites);

/**
 * @swagger
 * /favorite-places/{placeId}:
 *   delete:
 *     summary: Remove a place from my favorites
 *     tags: [FavoritePlaces]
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
 *         description: Place removed from favorites successfully
 *       404:
 *         description: Favorite place not found
 */
router.delete('/:placeId', isAuth, removeFavorite);

module.exports = router;