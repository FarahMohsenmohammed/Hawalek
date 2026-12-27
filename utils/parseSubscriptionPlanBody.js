const createHttpError = require('./createHttpError');
const {
    ANALYTICS_ITEM_VALUES
} = require('../constants/analyticsItemsConfig');

const MAX_NAME_LENGTH = 80;
const MAX_DESCRIPTION_LENGTH = 300;

const parseName = (value) => {
    if (typeof value !== 'string' || value.trim() === '') {
        throw createHttpError('name must be a non-empty text.', 422);
    }

    if (value.trim().length > MAX_NAME_LENGTH) {
        throw createHttpError(
            `name must be at most ${MAX_NAME_LENGTH} characters.`,
            422
        );
    }

    return value.trim();
};

const parseDescription = (value) => {
    if (typeof value !== 'string' || value.trim().length > MAX_DESCRIPTION_LENGTH) {
        throw createHttpError(
            `description must be a text of at most ${MAX_DESCRIPTION_LENGTH} characters.`,
            422
        );
    }

    return value.trim();
};

const parseDurationDays = (value) => {
    if (!Number.isInteger(value) || value < 1) {
        throw createHttpError(
            'durationDays must be a whole number of days, 1 or more.',
            422
        );
    }

    return value;
};

const parseAnalyticsItems = (value) => {
    const isValid =
        Array.isArray(value) &&
        value.every(item => ANALYTICS_ITEM_VALUES.includes(item));

    if (!isValid) {
        throw createHttpError(
            `analyticsItems must be a list of: ${ANALYTICS_ITEM_VALUES.join(', ')}.`,
            422
        );
    }

    return [...new Set(value)];
};

const parseIsActive = (value) => {
    if (typeof value !== 'boolean') {
        throw createHttpError('isActive must be true or false.', 422);
    }

    return value;
};

// Validates the body of "create plan" (isCreate) and "update plan".
// Only known fields are read. An update needs at least one of them.
const parseSubscriptionPlanBody = (body, { isCreate = false } = {}) => {
    const data =
        body !== null && typeof body === 'object' && !Array.isArray(body)
            ? body
            : {};

    if (isCreate && data.name === undefined) {
        throw createHttpError('name is required.', 422);
    }

    if (isCreate && data.durationDays === undefined) {
        throw createHttpError('durationDays is required.', 422);
    }

    if (isCreate && data.analyticsItems === undefined) {
        throw createHttpError(
            'analyticsItems is required (it can be an empty list).',
            422
        );
    }

    const plan = {};

    if (data.name !== undefined) {
        plan.name = parseName(data.name);
    }

    if (data.description !== undefined) {
        plan.description = parseDescription(data.description);
    }

    if (data.durationDays !== undefined) {
        plan.durationDays = parseDurationDays(data.durationDays);
    }

    if (data.analyticsItems !== undefined) {
        plan.analyticsItems = parseAnalyticsItems(data.analyticsItems);
    }

    if (data.isActive !== undefined) {
        plan.isActive = parseIsActive(data.isActive);
    }
    
    if (data.features !== undefined) {
    plan.features = data.features;
    }

    if (Object.keys(plan).length === 0) {
        throw createHttpError(
            'Send at least one of: name, description, durationDays, analyticsItems, isActive.',
            422
        );
    }

    return plan;
};

module.exports = parseSubscriptionPlanBody;
