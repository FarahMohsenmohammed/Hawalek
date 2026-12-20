const express = require('express');

const router = express.Router();

const {
    saveSearch,
    getMyRecentSearches,
    clearMyRecentSearches
} = require('../controllers/recentSearchController');

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

/**
 * @swagger
 * tags:
 *   name: RecentSearches
 *   description: Explorer's recent search history (linked to the account, available on every device)
 */

/**
 * @swagger
 * /recent-searches:
 *   post:
 *     summary: Save a search in my recent searches (Explorer only)
 *     description: >
 *       Searching the same text again moves it to the top instead of creating
 *       a duplicate. Only the newest 20 searches are kept. Searches made with
 *       GET /places?search= are saved automatically for logged-in explorers.
 *     tags: [RecentSearches]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [query]
 *             properties:
 *               query:
 *                 type: string
 *                 maxLength: 100
 *                 example: coffee
 *     responses:
 *       201:
 *         description: Search saved successfully
 *       400:
 *         description: Search query is empty or longer than 100 characters
 *       403:
 *         description: Access denied - explorer only
 */
router.post('/', isAuth, authorize('explorer'), saveSearch);

/**
 * @swagger
 * /recent-searches:
 *   get:
 *     summary: Get my recent searches, newest first (Explorer only)
 *     tags: [RecentSearches]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: My recent searches ordered by creation time, newest first
 *       403:
 *         description: Access denied - explorer only
 */
router.get('/', isAuth, authorize('explorer'), getMyRecentSearches);

/**
 * @swagger
 * /recent-searches:
 *   delete:
 *     summary: Clear all my recent searches permanently (Explorer only)
 *     tags: [RecentSearches]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All my recent searches were deleted (deletedCount in the response)
 *       403:
 *         description: Access denied - explorer only
 */
router.delete('/', isAuth, authorize('explorer'), clearMyRecentSearches);

module.exports = router;
