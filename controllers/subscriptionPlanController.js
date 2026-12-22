const mongoose = require('mongoose');

const SubscriptionPlan = require('../models/SubscriptionPlan');
const Place = require('../models/Place');
const createHttpError = require('../utils/createHttpError');
const { PLAN_FEATURES } = require('../constants/offerConfig');

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const KNOWN_FEATURES = Object.values(PLAN_FEATURES);

const handle = (action) => async (req, res, next) => {
    try {
        await action(req, res);
    } catch (err) {
        if (err.code === 11000) {
            err = createHttpError('A plan with this name already exists.', 409);
        }

        if (!err.statusCode) {
            err.statusCode = err.name === 'ValidationError' ? 422 : 500;
        }

        next(err);
    }
};

// Only known features are accepted, and each must be true or false.
const parseFeatures = (features) => {
    if (features === undefined) {
        return {};
    }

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

// ==========================================
// CREATE PLAN - admin
// ==========================================

exports.createPlan = handle(async (req, res) => {
    const { name, description, isActive } = req.body;

    if (typeof name !== 'string' || !name.trim()) {
        throw createHttpError('Plan name is required.', 422);
    }

    if (isActive !== undefined && typeof isActive !== 'boolean') {
        throw createHttpError('isActive must be true or false.', 422);
    }

    const plan = await SubscriptionPlan.create({
        name: name.trim(),
        description: typeof description === 'string' ? description : '',
        ...(isActive !== undefined && { isActive }),
        features: parseFeatures(req.body.features)
    });

    res.status(201).json({ message: 'Plan created successfully', plan });
});

// ==========================================
// GET PLANS - admin
// ==========================================

exports.getPlans = handle(async (req, res) => {
    const plans = await SubscriptionPlan.find().sort({ createdAt: 1 });

    res.status(200).json({ count: plans.length, plans });
});

// ==========================================
// UPDATE PLAN - admin
// ==========================================

// A change applies at once to every place on the plan: offers cannot be
// created or published as soon as the feature is switched off.
exports.updatePlan = handle(async (req, res) => {
    if (!isValidId(req.params.id)) {
        throw createHttpError('Invalid plan id.', 400);
    }

    const plan = await SubscriptionPlan.findById(req.params.id);

    if (!plan) {
        throw createHttpError('Plan not found.', 404);
    }

    const { name, description, isActive } = req.body;

    if (name !== undefined) {
        if (typeof name !== 'string' || !name.trim()) {
            throw createHttpError('Plan name cannot be empty.', 422);
        }

        plan.name = name.trim();
    }

    if (description !== undefined) {
        plan.description = typeof description === 'string' ? description : '';
    }

    if (isActive !== undefined) {
        if (typeof isActive !== 'boolean') {
            throw createHttpError('isActive must be true or false.', 422);
        }

        plan.isActive = isActive;
    }

    for (const [feature, value] of Object.entries(parseFeatures(req.body.features))) {
        plan.features[feature] = value;
    }

    await plan.save();

    res.status(200).json({ message: 'Plan updated successfully', plan });
});

// ==========================================
// ASSIGN A PLAN TO A PLACE - admin
// ==========================================

// planId = null removes the plan from the place.
exports.assignPlanToPlace = handle(async (req, res) => {
    const { placeId } = req.params;
    const { planId } = req.body;

    if (!isValidId(placeId)) {
        throw createHttpError('Invalid place id.', 400);
    }

    if (planId === undefined) {
        throw createHttpError('planId is required (use null to remove the plan).', 422);
    }

    if (planId !== null) {
        if (!isValidId(planId)) {
            throw createHttpError('Invalid plan id.', 400);
        }

        if (!(await SubscriptionPlan.exists({ _id: planId }))) {
            throw createHttpError('Plan not found.', 404);
        }
    }

    const place = await Place.findByIdAndUpdate(
        placeId,
        { $set: { subscriptionPlan: planId } },
        { new: true }
    ).populate('subscriptionPlan');

    if (!place) {
        throw createHttpError('Place not found.', 404);
    }

    res.status(200).json({
        message: 'Place plan updated successfully',
        placeId: place._id,
        subscriptionPlan: place.subscriptionPlan
    });
});
