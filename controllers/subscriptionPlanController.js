const createHttpError = require('../utils/createHttpError');
const { PLAN_FEATURES } = require('../constants/offerConfig');

const {
    listAnalyticsItems,
    listPlans,
    getPlan,
    createPlan,
    updatePlan,
    deletePlan,
    assignPlanToPlace
} = require('../services/subscriptionPlanService');

// [FROM YOUR BRANCH] Only known plan features are accepted.
const KNOWN_FEATURES = Object.values(PLAN_FEATURES);

// Sends the error to the error handler with a status code.
const handle = (action) => async (req, res, next) => {
    try {
        await action(req, res);
    } catch (err) {
        // [FROM YOUR BRANCH] Duplicate plan name.
        if (err.code === 11000) {
            err = createHttpError('A plan with this name already exists.', 409);
        }

        if (!err.statusCode) {
            // [FROM YOUR BRANCH] Mongoose validation errors are 422, not 500.
            err.statusCode = err.name === 'ValidationError' ? 422 : 500;
        }

        next(err);
    }
};

// [FROM YOUR BRANCH] Each feature must be a known name with a true/false value.
const parseFeatures = (features) => {
    if (features === null || typeof features !== 'object' || Array.isArray(features)) {
        throw createHttpError('features must be an object.', 422);
    }

    const parsed = {};

    for (const [name, value] of Object.entries(features)) {
        if (!KNOWN_FEATURES.includes(name)) {
            throw createHttpError(`Unknown plan feature: ${name}.`, 422);
        }

        if (typeof value !== 'boolean') {
            throw createHttpError(`Feature ${name} must be true or false.`, 422);
        }

        parsed[name] = value;
    }

    return parsed;
};

// Validates req.body.features only when the client sent it.
const withParsedFeatures = (body = {}) =>
    body.features === undefined
        ? body
        : { ...body, features: parseFeatures(body.features) };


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
    const plan = await createPlan(withParsedFeatures(req.body));

    res.status(201).json({
        message: 'Subscription plan created successfully.',
        plan
    });
});

// A change applies at once to every place on the plan: offers cannot be
// created or published as soon as the feature is switched off.
exports.updateSubscriptionPlan = handle(async (req, res) => {
    const plan = await updatePlan(req.params.id, withParsedFeatures(req.body));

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