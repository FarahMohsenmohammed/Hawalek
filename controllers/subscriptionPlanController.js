const {
    listAnalyticsItems,
    listPlans,
    getPlan,
    createPlan,
    updatePlan,
    deletePlan,
    assignPlanToPlace
} = require('../services/subscriptionPlanService');

// Sends the error to the error handler with a status code.
const handle = (action) => async (req, res, next) => {
    try {
        await action(req, res);
    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// ADMIN - ANALYTICS ITEMS A PLAN CAN UNLOCK
// ==========================================

exports.getAnalyticsItems = handle(async (req, res) => {
    res.status(200).json({ analyticsItems: listAnalyticsItems() });
});


// ==========================================
// ADMIN - SUBSCRIPTION PLANS
// ==========================================

exports.getSubscriptionPlans = handle(async (req, res) => {
    res.status(200).json(await listPlans());
});

exports.getSubscriptionPlan = handle(async (req, res) => {
    res.status(200).json({ plan: await getPlan(req.params.id) });
});

exports.createSubscriptionPlan = handle(async (req, res) => {
    const plan = await createPlan(req.body);

    res.status(201).json({
        message: 'Subscription plan created successfully.',
        plan
    });
});

exports.updateSubscriptionPlan = handle(async (req, res) => {
    const plan = await updatePlan(req.params.id, req.body);

    res.status(200).json({
        message: 'Subscription plan updated successfully.',
        plan
    });
});

exports.deleteSubscriptionPlan = handle(async (req, res) => {
    await deletePlan(req.params.id);

    res.status(200).json({
        message: 'Subscription plan deleted successfully.'
    });
});


// ==========================================
// ADMIN - GIVE A PLAN TO A PLACE
// ==========================================

exports.assignSubscriptionPlan = handle(async (req, res) => {
    const place = await assignPlanToPlace(
        req.params.placeId,
        req.body?.subscriptionPlan
    );

    res.status(200).json({
        message: 'Subscription plan assigned successfully.',
        place
    });
});
