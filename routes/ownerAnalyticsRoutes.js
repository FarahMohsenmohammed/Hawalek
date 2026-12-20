const express = require('express');
const router = express.Router();

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');
const requireAnalyticsItem = require('../middleware/requireAnalyticsItem');
const {
    ANALYTICS_ITEMS
} = require('../constants/analyticsItemsConfig');



const {
    comparePlaces,
    getPlaceKpis,
    getPlaceVisitTrends,
    getPlaceUserDistribution,
    getPlaceSentiment,
    getPlaceOverview,
    exportPlaceAnalytics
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
router.get(
    '/places/compare',
    isAuth,
    authorize('owner'),
    requireAnalyticsItem(ANALYTICS_ITEMS.PLACE_COMPARISON),
    comparePlaces
);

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
router.get(
    '/places/kpis',
    isAuth,
    authorize('owner'),
    requireAnalyticsItem(ANALYTICS_ITEMS.KPIS),
    getPlaceKpis
);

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
    requireAnalyticsItem(ANALYTICS_ITEMS.VISIT_TRENDS),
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
    requireAnalyticsItem(ANALYTICS_ITEMS.USER_DISTRIBUTION),
    getPlaceUserDistribution
);

/**
 * @swagger
 * /owner-analytics/places/sentiment:
 *   get:
 *     summary: Get the review sentiment of one of my places over time (Owner only)
 *     description: >
 *       Returns how many reviews of the place are positive, neutral or
 *       negative in each time bucket. The sentiment comes from the review
 *       comment only (Arabic or English), never from the star rating.
 *       Only reviews with a completed analysis are counted. With
 *       mode=percentage each value is the count divided by all analysed
 *       reviews of the same bucket, multiplied by 100 (also when a single
 *       sentiment is selected). Dates are in Egypt time and weeks start on
 *       Monday. Buckets without reviews are returned with zeros.
 *     tags: [OwnerAnalytics]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: placeId
 *         required: true
 *         schema:
 *           type: string
 *         description: One of my places
 *       - in: query
 *         name: sentiment
 *         schema:
 *           type: string
 *           enum: [all, positive, neutral, negative]
 *           default: all
 *       - in: query
 *         name: range
 *         schema:
 *           type: string
 *           enum: [last_7_days, last_30_days, last_90_days, last_1_year]
 *           default: last_30_days
 *       - in: query
 *         name: grouping
 *         schema:
 *           type: string
 *           enum: [daily, weekly, monthly]
 *           default: daily
 *       - in: query
 *         name: mode
 *         schema:
 *           type: string
 *           enum: [count, percentage]
 *           default: count
 *     responses:
 *       200:
 *         description: Sentiment values of each bucket and of the whole period
 *       403:
 *         description: placeId does not belong to the owner, or the user is not an owner
 *       422:
 *         description: Missing or invalid placeId, sentiment, range, grouping or mode
 */
router.get(
    '/places/sentiment',
    isAuth,
    authorize('owner'),
    requireAnalyticsItem(ANALYTICS_ITEMS.SENTIMENT),
    getPlaceSentiment
);

/**
 * @swagger
 * /owner-analytics/places/overview:
 *   get:
 *     summary: Get the analytics of one of my places, only the items my plan unlocks (Owner only)
 *     description: >
 *       Returns the analytics of ONE place in a single response: KPIs, visit
 *       trends, user distribution and review sentiment. The response has only
 *       the items unlocked by the subscription plan of the place, and
 *       `unlockedItems` lists them. Locked items are not in the response.
 *       The plan is read on every request, so a change made by the admin
 *       applies at once.
 *     tags: [OwnerAnalytics]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: placeId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: range
 *         schema:
 *           type: string
 *           enum: [last_7_days, last_30_days, last_90_days]
 *         description: Time range of the KPIs and the hourly visits. No range means all time.
 *       - in: query
 *         name: sentiment
 *         schema:
 *           type: string
 *           enum: [all, positive, neutral, negative]
 *           default: all
 *       - in: query
 *         name: sentimentRange
 *         schema:
 *           type: string
 *           enum: [last_7_days, last_30_days, last_90_days, last_1_year]
 *       - in: query
 *         name: grouping
 *         schema:
 *           type: string
 *           enum: [daily, weekly, monthly]
 *           default: daily
 *       - in: query
 *         name: mode
 *         schema:
 *           type: string
 *           enum: [count, percentage]
 *           default: count
 *     responses:
 *       200:
 *         description: place, filters, unlockedItems and analytics (unlocked items only)
 *       403:
 *         description: The place is not owned by the user, or it has no active subscription plan
 *       422:
 *         description: Missing or invalid placeId or filters
 */
router.get(
    '/places/overview',
    isAuth,
    authorize('owner'),
    getPlaceOverview
);

/**
 * @swagger
 * /owner-analytics/places/export:
 *   get:
 *     summary: Export the analytics of one of my places as Excel or CSV (Owner only)
 *     description: >
 *       Downloads a file with the analytics of ONE place: report details, KPIs,
 *       hourly visits and weekly growth, users by city, locals vs visitors,
 *       and review sentiment over time. Only the analytics unlocked by the
 *       active subscription plan of the place are included, and they use the
 *       selected filters. Excel gives one sheet per table. CSV gives one file
 *       with all tables one after the other (UTF-8 with BOM).
 *     tags: [OwnerAnalytics]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: placeId
 *         required: true
 *         schema:
 *           type: string
 *         description: One of my places
 *       - in: query
 *         name: format
 *         required: true
 *         schema:
 *           type: string
 *           enum: [xlsx, csv]
 *       - in: query
 *         name: range
 *         schema:
 *           type: string
 *           enum: [last_7_days, last_30_days, last_90_days]
 *         description: Time range of the KPIs and the hourly visits. No range means all time.
 *       - in: query
 *         name: sentiment
 *         schema:
 *           type: string
 *           enum: [all, positive, neutral, negative]
 *           default: all
 *       - in: query
 *         name: sentimentRange
 *         schema:
 *           type: string
 *           enum: [last_7_days, last_30_days, last_90_days, last_1_year]
 *         description: Time range of the sentiment. Default is range, or last_30_days when there is no range.
 *       - in: query
 *         name: grouping
 *         schema:
 *           type: string
 *           enum: [daily, weekly, monthly]
 *           default: daily
 *       - in: query
 *         name: mode
 *         schema:
 *           type: string
 *           enum: [count, percentage]
 *           default: count
 *     responses:
 *       200:
 *         description: The analytics file
 *         content:
 *           application/vnd.openxmlformats-officedocument.spreadsheetml.sheet:
 *             schema:
 *               type: string
 *               format: binary
 *           text/csv:
 *             schema:
 *               type: string
 *               format: binary
 *       403:
 *         description: The place is not owned by the user, it has no active subscription plan, or the plan has no exportable analytics
 *       422:
 *         description: Missing or invalid placeId, format or filters
 */
router.get(
    '/places/export',
    isAuth,
    authorize('owner'),
    exportPlaceAnalytics
);
module.exports = router;