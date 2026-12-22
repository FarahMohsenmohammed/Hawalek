const express = require('express');
const router = express.Router();
const optionalAuth = require('../middleware/optionalAuth');
const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

const {
    createPlace,
    getMyPlaces,
    getMyPlaceById,
    getMyPlaceFullDetails,
    updatePlace,
    getOwnerDashboard,
    getPlaces,
    getSuggestedPlaces,
    getPlaceById,
    getAllPlacesForAdmin,
    approvePlace,
    rejectPlace,
    deletePlace,
    deleteMyPlace
} = require('../controllers/placeController');

/**
 * @swagger
 * tags:
 *   name: Places
 *   description: Places - public browsing, owner management, and admin approval
 */

// ==========================================
// EXPLORER / PUBLIC
// ==========================================

/**
 * @swagger
 * /places:
 *   get:
 *     summary: Get all approved and active places (public)
 *     tags: [Places]
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Filter by place name
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: Filter by category ID
 *       - in: query
 *         name: district
 *         schema:
 *           type: string
 *         description: Filter by district ID
 *       - in: query
 *         name: features
 *         schema:
 *           type: string
 *         description: Comma-separated feature IDs. Only places having ALL of them are returned.
 *     responses:
 *       200:
 *         description: List of approved, active places
 */
router.get('/', optionalAuth, getPlaces);

/**
 * @swagger
 * /places/nearby:
 *   get:
 *     summary: Get places within 3 km of my current location (Explorer only)
 *     tags: [Places]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Nearby places with distanceMeters/distanceKm for each
 *       400:
 *         description: Your location is not available
 *       403:
 *         description: Access denied - explorer only
 */
router.get('/suggested', isAuth, authorize('explorer'), getSuggestedPlaces);

// ==========================================
// OWNER
// ==========================================

/**
 * @swagger
 * /places/owner:
 *   post:
 *     summary: Create a new place (Owner only)
 *     tags: [Places]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [category, district, placeName, businessPhones, address, location]
 *             properties:
 *               category:
 *                 type: string
 *                 example: 6a79b3957b79679ff7e0beec
 *               district:
 *                 type: string
 *                 example: 6a79b3df7b79679ff7e0beee
 *               placeName:
 *                 type: string
 *                 example: Cafe Beni
 *               businessPhones:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["0822012345"]
 *               address:
 *                 type: string
 *                 example: 15 El Gomhoria St
 *               description:
 *                 type: string
 *                 example: Cozy cafe with fresh coffee
 *               location:
 *                 type: object
 *                 properties:
 *                   type:
 *                     type: string
 *                     example: Point
 *                   coordinates:
 *                     type: array
 *                     items:
 *                       type: number
 *                     example: [31.0994, 29.0661]
 *               openingTime:
 *                 type: string
 *                 example: "09:00"
 *               closingTime:
 *                 type: string
 *                 example: "23:00"
 *               isOpen24h:
 *                 type: boolean
 *                 example: false
 *               features:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: Place created successfully, pending admin approval
 *       403:
 *         description: Access denied - owner only
 */
router.post('/owner', isAuth, authorize('owner'), createPlace);

/**
 * @swagger
 * /places/owner/my-places:
 *   get:
 *     summary: Get all of my places (Owner only)
 *     tags: [Places]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of my places
 *       403:
 *         description: Access denied - owner only
 */
router.get('/owner/my-places', isAuth, authorize('owner'), getMyPlaces);

/**
 * @swagger
 * /places/owner/dashboard:
 *   get:
 *     summary: Get owner dashboard - totals, review stats, subscription alerts (Owner only)
 *     tags: [Places]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard summary across all of my places
 *       403:
 *         description: Access denied - owner only
 */
router.get('/owner/dashboard', isAuth, authorize('owner'), getOwnerDashboard);

/**
 * @swagger
 * /places/owner/my-places/{id}:
 *   get:
 *     summary: Get one of my places by ID - basic data (Owner only)
 *     tags: [Places]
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
 *         description: Place data
 *       404:
 *         description: Place not found
 */
router.get('/owner/my-places/:id', isAuth, authorize('owner'), getMyPlaceById);

/**
 * @swagger
 * /places/owner/my-places/{id}/full:
 *   get:
 *     summary: Get one of my places with menu images, place images, and review stats (Owner only)
 *     tags: [Places]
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
 *         description: Full place details bundle
 *       404:
 *         description: Place not found
 */
router.get('/owner/my-places/:id/full', isAuth, authorize('owner'), getMyPlaceFullDetails);

/**
 * @swagger
 * /places/owner/{id}:
 *   patch:
 *     summary: Update one of my places (Owner only). Changing approval-sensitive fields resets approvalStatus to pending.
 *     tags: [Places]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               placeName:
 *                 type: string
 *               address:
 *                 type: string
 *               description:
 *                 type: string
 *               openingTime:
 *                 type: string
 *               closingTime:
 *                 type: string
 *               isOpen24h:
 *                 type: boolean
 *               features:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Place updated successfully
 *       404:
 *         description: Place not found
 */
router.patch('/owner/:id', isAuth, authorize('owner'), updatePlace);

/**
 * @swagger
 * /places/owner/{id}:
 *   delete:
 *     summary: Delete one of my places (Owner only)
 *     tags: [Places]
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
 *         description: Place deleted successfully
 *       404:
 *         description: Place not found or you are not the owner
 */
router.delete('/owner/:id', isAuth, authorize('owner'), deleteMyPlace);

// ==========================================
// ADMIN
// ==========================================

/**
 * @swagger
 * /places/admin/all:
 *   get:
 *     summary: Get all places regardless of status (Admin only)
 *     tags: [Places]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of all places
 *       403:
 *         description: Access denied - admin only
 */
router.get('/admin/all', isAuth, authorize('admin'), getAllPlacesForAdmin);

/**
 * @swagger
 * /places/admin/{id}/approve:
 *   patch:
 *     summary: Approve a place and activate its subscription (Admin only)
 *     tags: [Places]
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
 *             required: [subscriptionPlan]
 *             properties:
<<<<<<< HEAD
 *               subscriptionDuration:
 *                 type: integer
 *                 description: Subscription length in days
 *                 example: 30
 *               subscriptionPlanId:
 *                 type: string
 *                 description: Optional. The subscription plan (features) of the place
=======
 *               subscriptionPlan:
 *                 type: string
 *                 description: Id of an active subscription plan (see /subscription-plans). The plan decides how many days the subscription lasts and which analytics items the owner can use.
>>>>>>> origin/main
 *     responses:
 *       200:
 *         description: Place approved and subscription activated; nearby explorers notified
 *       422:
 *         description: subscriptionPlan missing, not active or without a duration, or place location missing
 *       404:
 *         description: Place not found
 */
router.patch('/admin/:id/approve', isAuth, authorize('admin'), approvePlace);

/**
 * @swagger
 * /places/admin/{id}/reject:
 *   patch:
 *     summary: Reject a place (Admin only)
 *     tags: [Places]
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
 *         description: Place rejected successfully
 *       404:
 *         description: Place not found
 */
router.patch('/admin/:id/reject', isAuth, authorize('admin'), rejectPlace);

/**
 * @swagger
 * /places/admin/{id}:
 *   delete:
 *     summary: Delete any place (Admin only)
 *     tags: [Places]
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
 *         description: Place deleted successfully
 *       404:
 *         description: Place not found
 */
router.delete('/admin/:id', isAuth, authorize('admin'), deletePlace);

// ==========================================
// PUBLIC - PLACE BY ID
// ==========================================
// NOTE: this must stay LAST - it's a catch-all ':id' pattern that would
// otherwise swallow routes like '/nearby' or '/owner/...' if moved above
// them.

/**
 * @swagger
 * /places/{id}:
 *   get:
 *     summary: Get one approved, active place by ID (public)
 *     description: >
 *       Public endpoint. If a valid Explorer Bearer token is sent, the first
 *       open is tracked as a page_view and later opens as return_visit.
 *     tags: [Places]
 *     security:
 *       - {}
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Place details
 *       400:
 *         description: Invalid place id
 *       401:
 *         description: Invalid or expired token
 *       404:
 *         description: Place not found
 */
router.get('/:id', optionalAuth, getPlaceById);


module.exports = router;