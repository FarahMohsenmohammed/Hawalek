const SubscriptionPlan = require('../models/SubscriptionPlan');
const Place = require('../models/Place');
const createHttpError = require('../utils/createHttpError');
const isObjectIdString = require('../utils/isObjectIdString');
const parseSubscriptionPlanBody = require('../utils/parseSubscriptionPlanBody');
const {
    ANALYTICS_ITEM_DETAILS
} = require('../constants/analyticsItemsConfig');

const defaultModels = {
    SubscriptionPlan,
    Place
};

const DUPLICATE_KEY_ERROR_CODE = 11000;

const assertValidId = (id, name) => {
    if (!isObjectIdString(id)) {
        throw createHttpError(`${name} must be a valid id.`, 422);
    }
};

const rethrowDuplicateName = (error) => {
    if (error?.code === DUPLICATE_KEY_ERROR_CODE) {
        throw createHttpError('A plan with this name already exists.', 409);
    }

    throw error;
};

// ==========================================
// ADMIN - PLANS
// ==========================================

// The analytics items an admin can put in a plan.
const listAnalyticsItems = () => ANALYTICS_ITEM_DETAILS;

const listPlans = async ({ SubscriptionPlan: PlanModel } = defaultModels) => ({
    plans: await PlanModel.find().sort({ name: 1 }).lean()
});

const getPlan = async (planId, { SubscriptionPlan: PlanModel } = defaultModels) => {
    assertValidId(planId, 'id');

    const plan = await PlanModel.findById(planId).lean();

    if (!plan) {
        throw createHttpError('Subscription plan not found.', 404);
    }

    return plan;
};

const createPlan = async (body, { SubscriptionPlan: PlanModel } = defaultModels) => {
    const data = parseSubscriptionPlanBody(body, { isCreate: true });

    try {
        const plan = await PlanModel.create(data);
        return plan.toObject();
    } catch (error) {
        return rethrowDuplicateName(error);
    }
};

// The change applies at once to every place that has this plan, because
// analytics access reads the plan on every request.
const updatePlan = async (
    planId,
    body,
    { SubscriptionPlan: PlanModel } = defaultModels
) => {
    assertValidId(planId, 'id');
    const data = parseSubscriptionPlanBody(body);

    let plan;

    try {
        plan = await PlanModel.findByIdAndUpdate(
            planId,
            { $set: data },
            { new: true, runValidators: true }
        ).lean();
    } catch (error) {
        return rethrowDuplicateName(error);
    }

    if (!plan) {
        throw createHttpError('Subscription plan not found.', 404);
    }

    return plan;
};

// A plan that places use cannot be deleted. Deactivate it instead.
const deletePlan = async (
    planId,
    { SubscriptionPlan: PlanModel, Place: PlaceModel } = defaultModels
) => {
    assertValidId(planId, 'id');

    if (await PlaceModel.exists({ subscriptionPlan: planId })) {
        throw createHttpError(
            'This plan is used by places. Move them to another plan or deactivate the plan instead.',
            409
        );
    }

    const plan = await PlanModel.findByIdAndDelete(planId).lean();

    if (!plan) {
        throw createHttpError('Subscription plan not found.', 404);
    }
};

// ==========================================
// ADMIN - GIVE A PLAN TO A PLACE
// ==========================================

// Returns the plan if it exists and can be given to places.
const findAssignablePlan = async (
    planId,
    { SubscriptionPlan: PlanModel } = defaultModels
) => {
    if (!isObjectIdString(planId)) {
        throw createHttpError('subscriptionPlan must be a valid plan id.', 422);
    }

    const plan = await PlanModel.findById(planId)
        .select('name isActive durationDays')
        .lean();

    if (!plan) {
        throw createHttpError('Subscription plan not found.', 404);
    }

    if (!plan.isActive) {
        throw createHttpError('This subscription plan is not active.', 422);
    }

    return plan;
};

// Same as findAssignablePlan, and the plan must have a duration.
// Used when the admin approves a place: the plan decides how long the
// subscription lasts.
const findPlanForApproval = async (planId, models = defaultModels) => {
    const plan = await findAssignablePlan(planId, models);

    if (!Number.isInteger(plan.durationDays) || plan.durationDays < 1) {
        throw createHttpError(
            'This subscription plan has no duration. Set durationDays on the plan first.',
            422
        );
    }

    return plan;
};

// Changes the plan of a place. The new plan applies from the next request.
// The start date and the length of the subscription do not change.
const assignPlanToPlace = async (
    placeId,
    planId,
    models = defaultModels
) => {
    assertValidId(placeId, 'placeId');

    const plan = await findAssignablePlan(planId, models);

    const place = await models.Place.findByIdAndUpdate(
        placeId,
        { $set: { subscriptionPlan: plan._id } },
        { new: true }
    )
        .select('placeName subscriptionPlan')
        .lean();

    if (!place) {
        throw createHttpError('Place not found.', 404);
    }

    return {
        placeId: String(place._id),
        placeName: place.placeName,
        subscriptionPlan: { id: String(plan._id), name: plan.name }
    };
};

module.exports = {
    listAnalyticsItems,
    listPlans,
    getPlan,
    createPlan,
    updatePlan,
    deletePlan,
    findAssignablePlan,
    findPlanForApproval,
    assignPlanToPlace
};
