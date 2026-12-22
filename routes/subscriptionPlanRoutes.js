const express = require('express');

const router = express.Router();

const {
    createPlan,
    getPlans,
    updatePlan,
    assignPlanToPlace
} = require('../controllers/subscriptionPlanController');

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

/**
 * @swagger
 * tags:
 *   name: SubscriptionPlans
 *   description: Subscription plans and the features they include (Admin Panel)
 */

/**
 * @swagger
 * /subscription-plans:
 *   post:
 *     summary: Create a subscription plan (Admin only)
 *     tags: [SubscriptionPlans]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *                 example: Premium
 *               description:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *               features:
 *                 type: object
 *                 properties:
 *                   offersAndDiscounts:
 *                     type: boolean
 *                     example: true
 *     responses:
 *       201:
 *         description: Plan created
 *       409:
 *         description: A plan with this name already exists
 */
router.post('/', isAuth, authorize('admin'), createPlan);

/**
 * @swagger
 * /subscription-plans:
 *   get:
 *     summary: Get all subscription plans (Admin only)
 *     tags: [SubscriptionPlans]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of plans
 */
router.get('/', isAuth, authorize('admin'), getPlans);

/**
 * @swagger
 * /subscription-plans/assign/{placeId}:
 *   patch:
 *     summary: Set the subscription plan of a place (Admin only)
 *     tags: [SubscriptionPlans]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: placeId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [planId]
 *             properties:
 *               planId:
 *                 type: string
 *                 nullable: true
 *                 description: Plan id, or null to remove the plan
 *     responses:
 *       200:
 *         description: Plan of the place updated
 *       404:
 *         description: Place or plan not found
 */
router.patch('/assign/:placeId', isAuth, authorize('admin'), assignPlanToPlace);

/**
 * @swagger
 * /subscription-plans/{id}:
 *   patch:
 *     summary: Update a plan and its features (Admin only)
 *     description: The change applies at once to every place on this plan.
 *     tags: [SubscriptionPlans]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *               features:
 *                 type: object
 *                 properties:
 *                   offersAndDiscounts:
 *                     type: boolean
 *     responses:
 *       200:
 *         description: Plan updated
 *       404:
 *         description: Plan not found
 */
router.patch('/:id', isAuth, authorize('admin'), updatePlan);

module.exports = router;
