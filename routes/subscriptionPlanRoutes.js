const express = require('express');
const router = express.Router();

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');
const {
    getAnalyticsItems,
    getSubscriptionPlans,
    getSubscriptionPlan,
    createSubscriptionPlan,
    updateSubscriptionPlan,
    deleteSubscriptionPlan,
    assignSubscriptionPlan
} = require('../controllers/subscriptionPlanController');

/**
 * @swagger
 * tags:
 *   name: SubscriptionPlans
 *   description: Subscription plans and the analytics items each plan unlocks (Admin only)
 */

/**
 * @swagger
 * /subscription-plans/analytics-items:
 *   get:
 *     summary: List the analytics items a plan can unlock (Admin only)
 *     tags: [SubscriptionPlans]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: key, label and description of every analytics item
 */
router.get('/analytics-items', isAuth, authorize('admin'), getAnalyticsItems);

/**
 * @swagger
 * /subscription-plans:
 *   get:
 *     summary: List all subscription plans (Admin only)
 *     tags: [SubscriptionPlans]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Plans with the analytics items they unlock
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
 *             required: [name, durationDays, analyticsItems]
 *             properties:
 *               name:
 *                 type: string
 *                 example: Standard
 *               description:
 *                 type: string
 *               durationDays:
 *                 type: integer
 *                 description: Length of the subscription in days
 *                 example: 30
 *               analyticsItems:
 *                 type: array
 *                 description: Can be empty. Use GET /subscription-plans/analytics-items for the allowed keys.
 *                 items:
 *                   type: string
 *                   enum: [place_comparison, kpis, visit_trends, user_distribution, sentiment]
 *               isActive:
 *                 type: boolean
 *                 default: true
 *     responses:
 *       201:
 *         description: Plan created
 *       409:
 *         description: A plan with this name already exists
 *       422:
 *         description: Invalid name, durationDays, analyticsItems or isActive
 */
router.get('/', isAuth, authorize('admin'), getSubscriptionPlans);
router.post('/', isAuth, authorize('admin'), createSubscriptionPlan);

/**
 * @swagger
 * /subscription-plans/places/{placeId}:
 *   patch:
 *     summary: Change the subscription plan of a place (Admin only)
 *     description: The new plan applies from the next analytics request.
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
 *             required: [subscriptionPlan]
 *             properties:
 *               subscriptionPlan:
 *                 type: string
 *                 description: Id of an active plan
 *     responses:
 *       200:
 *         description: Plan assigned
 *       404:
 *         description: Place or plan not found
 *       422:
 *         description: Invalid id, or the plan is not active
 */
router.patch('/places/:placeId', isAuth, authorize('admin'), assignSubscriptionPlan);

/**
 * @swagger
 * /subscription-plans/{id}:
 *   get:
 *     summary: Get one subscription plan (Admin only)
 *     tags: [SubscriptionPlans]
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
 *         description: The plan
 *       404:
 *         description: Plan not found
 *   patch:
 *     summary: Update a subscription plan (Admin only)
 *     description: >
 *       Changing analyticsItems applies at once to every place that has this
 *       plan. Send only the fields you want to change.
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
 *               durationDays:
 *                 type: integer
 *                 description: Used for places approved from now on. Places already approved keep their own subscription length.
 *               analyticsItems:
 *                 type: array
 *                 items:
 *                   type: string
 *                   enum: [place_comparison, kpis, visit_trends, user_distribution, sentiment]
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Plan updated
 *       404:
 *         description: Plan not found
 *       409:
 *         description: A plan with this name already exists
 *       422:
 *         description: Nothing to update, or an invalid value
 *   delete:
 *     summary: Delete a subscription plan (Admin only)
 *     description: A plan used by places cannot be deleted. Deactivate it instead.
 *     tags: [SubscriptionPlans]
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
 *         description: Plan deleted
 *       404:
 *         description: Plan not found
 *       409:
 *         description: The plan is used by places
 */
router.get('/:id', isAuth, authorize('admin'), getSubscriptionPlan);
router.patch('/:id', isAuth, authorize('admin'), updateSubscriptionPlan);
router.delete('/:id', isAuth, authorize('admin'), deleteSubscriptionPlan);

module.exports = router;
