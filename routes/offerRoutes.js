const express = require('express');

const router = express.Router();

const {
    createOffer,
    publishOffer,
    getMyOffers,
    getPlaceOffers,
    getOffer
} = require('../controllers/offerController');

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

/**
 * @swagger
 * tags:
 *   name: Offers
 *   description: Offers and discounts published by business owners
 */

/**
 * @swagger
 * /offers:
 *   post:
 *     summary: Create an offer (draft) for one of my places (Owner only)
 *     description: >
 *       Allowed only when the place is approved, its subscription is active and
 *       its subscription plan (configured by the admin) includes offers and
 *       discounts. The offer is saved as a draft until it is published.
 *     tags: [Offers]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [placeId, title, discountType, discountValue, endDate]
 *             properties:
 *               placeId:
 *                 type: string
 *               title:
 *                 type: string
 *                 maxLength: 100
 *                 example: 20% off all drinks
 *               description:
 *                 type: string
 *                 maxLength: 500
 *               discountType:
 *                 type: string
 *                 enum: [percentage, fixed]
 *               discountValue:
 *                 type: number
 *                 example: 20
 *               startDate:
 *                 type: string
 *                 format: date-time
 *                 description: Defaults to now
 *               endDate:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       201:
 *         description: Offer created as a draft
 *       403:
 *         description: Subscription not active, or the plan does not include offers and discounts
 *       404:
 *         description: Place not found (or it belongs to another owner)
 *       422:
 *         description: Invalid offer data
 */
router.post('/', isAuth, authorize('owner'), createOffer);

/**
 * @swagger
 * /offers/my:
 *   get:
 *     summary: Get my offers, newest first (Owner only)
 *     tags: [Offers]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: placeId
 *         schema:
 *           type: string
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [draft, published]
 *     responses:
 *       200:
 *         description: My offers
 */
router.get('/my', isAuth, authorize('owner'), getMyOffers);

/**
 * @swagger
 * /offers/place/{placeId}:
 *   get:
 *     summary: Get the running offers of a place
 *     tags: [Offers]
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
 *         description: Published offers that are running now
 *       404:
 *         description: Place not found
 */
router.get('/place/:placeId', isAuth, getPlaceOffers);

/**
 * @swagger
 * /offers/{id}/publish:
 *   post:
 *     summary: Publish one of my draft offers and notify explorers (Owner only)
 *     description: >
 *       The subscription and the plan are checked again when publishing.
 *       Every active explorer gets a notification.
 *     tags: [Offers]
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
 *         description: Offer published (notificationsSent in the response)
 *       403:
 *         description: Subscription not active, or the plan does not include offers and discounts
 *       404:
 *         description: Offer not found (or it belongs to another owner)
 *       409:
 *         description: Offer is already published
 *       422:
 *         description: The offer has already ended
 */
router.post('/:id/publish', isAuth, authorize('owner'), publishOffer);

/**
 * @swagger
 * /offers/{id}:
 *   get:
 *     summary: Get one offer (opened from a notification)
 *     description: Explorers see only published offers that are running; the owner sees his own offers always.
 *     tags: [Offers]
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
 *         description: The offer
 *       404:
 *         description: Offer not found
 */
router.get('/:id', isAuth, getOffer);

module.exports = router;
