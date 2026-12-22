const createHttpError = require('../utils/createHttpError');
const { getOwnerAnalyticsAccess } = require('../services/analyticsAccessService');
const {
    ANALYTICS_ITEM_LABELS
} = require('../constants/analyticsItemsConfig');

// Access control of one analytics item. Use it after isAuth and authorize('owner').
//
// - A request for ONE of the owner's places (placeId) whose plan does not
//   include the item is refused (403).
// - The items of the other places are decided by req.analyticsAccess, so the
//   controller returns only the places that have the item:
//     ownedPlaceIds     all places of the owner
//     unlockedPlaceIds  places whose plan includes the item
// A place of another owner is not handled here, the analytics services
// refuse it with their own 403.
const requireAnalyticsItem = (item) => async (req, res, next) => {
    try {
        const access = await getOwnerAnalyticsAccess({ ownerId: req.userId });

        const unlockedPlaceIds = new Set(
            [...access]
                .filter(([, items]) => items.includes(item))
                .map(([placeId]) => placeId)
        );

        const requestedPlaceId =
            typeof req.query.placeId === 'string'
                ? req.query.placeId.toLowerCase()
                : undefined;

        if (
            requestedPlaceId !== undefined &&
            access.has(requestedPlaceId) &&
            !unlockedPlaceIds.has(requestedPlaceId)
        ) {
            throw createHttpError(
                `Your subscription plan does not include ${ANALYTICS_ITEM_LABELS[item]}.`,
                403
            );
        }

        req.analyticsAccess = {
            item,
            ownedPlaceIds: new Set(access.keys()),
            unlockedPlaceIds
        };

        next();
    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};

module.exports = requireAnalyticsItem;
