const express = require('express');
const router = express.Router();

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');



const {
    comparePlaces,
    getPlaceKpis,
    getPlaceVisitTrends,
    getPlaceUserDistribution
} = require('../controllers/ownerAnalyticsController');
/**
 * @swagger
 * tags:
 *   name: OwnerAnalytics
 *   description: Analytics for business owners
 */

/**
 * @swagger
 * /owner-analytics/places/compare:
 *   get:
 *     summary: Compare the performance of my places (Owner only)
 *     description: >
 *       Compares two or more places of the logged-in owner inside a time range.
 *       Send placeIds (at least two) or selectAll=true, not both.
 *       overallPerformance is a score from 0 to 100 measured against the best
 *       place in the selection, so it changes when the selection changes.
 *     tags: [OwnerAnalytics]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: range
 *         required: true
 *         schema:
 *           type: string
 *           enum: [last_7_days, last_30_days, last_90_days]
 *       - in: query
 *         name: placeIds
 *         schema:
 *           type: string
 *         description: Comma separated place ids (at least two)
 *         example: 6a92cb7c1f98e4b08c8cbe01,6a92cb7c1f98e4b08c8cbe02
 *       - in: query
 *         name: selectAll
 *         schema:
 *           type: boolean
 *         description: Compare all places of the owner
 *     responses:
 *       200:
 *         description: Places with their metrics and rank, best first
 *       403:
 *         description: A selected place does not belong to the owner, or the user is not an owner
 *       422:
 *         description: Invalid range, invalid ids, fewer than two places, or both placeIds and selectAll sent
 */
router.get('/places/compare', isAuth, authorize('owner'), comparePlaces);

/**
 * @swagger
 * /owner-analytics/places/kpis:
 *   get:
 *     summary: Get the KPIs of my places (Owner only)
 *     description: >
 *       Returns totalVisits, pageViews, returnVisits, reviews, buttonClicks and
 *       performance for each of the logged-in owner's places.
 *       totalVisits = pageViews + returnVisits. Without range the numbers cover
 *       all time. performance is a score from 0 to 100 measured against the
 *       owner's best place.
 *     tags: [OwnerAnalytics]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: range
 *         schema:
 *           type: string
 *           enum: [last_7_days, last_30_days, last_90_days]
 *         description: Optional. Leave empty for all time
 *       - in: query
 *         name: placeId
 *         schema:
 *           type: string
 *         description: Optional. Return only this place (must be one of my places)
 *     responses:
 *       200:
 *         description: KPIs of each place, sorted by place name
 *       403:
 *         description: placeId does not belong to the owner, or the user is not an owner
 *       422:
 *         description: Invalid range or placeId
 */
router.get('/places/kpis', isAuth, authorize('owner'), getPlaceKpis);

/**
 * @swagger
 * /owner-analytics/places/visit-trends:
 *   get:
 *     summary: Get hourly visits and weekly growth of my places (Owner only)
 *     description: >
 *       For each place returns the number of visits in each hour of the day
 *       (0-23, Egypt time, Africa/Cairo) and the weekly growth. Visits are
 *       first visits plus return visits. Weekly growth compares the most
 *       recent 7 days with the 7 days before them. When the previous 7 days
 *       have no visits, growthPercentage is 0 if this week also has none,
 *       and 100 if this week has visits. range limits the hourly visits
 *       only, and no range means all time.
 *     tags: [OwnerAnalytics]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: range
 *         schema:
 *           type: string
 *           enum: [last_7_days, last_30_days, last_90_days]
 *         description: Optional. Leave empty for all time
 *       - in: query
 *         name: placeId
 *         schema:
 *           type: string
 *         description: Optional. Return only this place (must be one of my places)
 *     responses:
 *       200:
 *         description: Hourly visits and weekly growth of each place, sorted by place name
 *       403:
 *         description: placeId does not belong to the owner, or the user is not an owner
 *       422:
 *         description: Invalid range or placeId
 */
router.get(
    '/places/visit-trends',
    isAuth,
    authorize('owner'),
    getPlaceVisitTrends
);
/**
 * @swagger
 * /owner-analytics/places/user-distribution:
 *   get:
 *     summary: Get where the users of my places come from (Owner only)
 *     description: >
 *       For each place returns the number of unique users who interacted with
 *       it, grouped by their registered home city, and how many of them are
 *       locals (home city is the city of the place) and visitors (home city is
 *       another city). Each user is counted once per place. Users without a
 *       registered home city are not counted in the cities or in locals and
 *       visitors (see usersWithoutHomeCity). The user's current GPS location
 *       is not used.
 *     tags: [OwnerAnalytics]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: placeId
 *         schema:
 *           type: string
 *         description: Optional. Return only this place (must be one of my places)
 *     responses:
 *       200:
 *         description: User distribution of each place, sorted by place name
 *       403:
 *         description: placeId does not belong to the owner, or the user is not an owner
 *       422:
 *         description: Invalid placeId
 */
router.get(
    '/places/user-distribution',
    isAuth,
    authorize('owner'),
    getPlaceUserDistribution
);
module.exports = router;