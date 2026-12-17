const createHttpError = require('./createHttpError');

// placeIds can arrive as ?placeIds=a,b  or  ?placeIds=a&placeIds=b
// Returns undefined when the client did not send placeIds at all.
const parsePlaceIds = (value) => {
    if (value === undefined) {
        return undefined;
    }

    return [value]
        .flat()
        .flatMap(item => String(item).split(','))
        .map(item => item.trim())
        .filter(item => item !== '');
};

// Only the words true / false are accepted. Missing means false.
const parseSelectAll = (value) => {
    if (value === undefined || value === 'false') {
        return false;
    }

    if (value === 'true') {
        return true;
    }

    throw createHttpError('selectAll must be true or false.', 422);
};

module.exports = {
    parsePlaceIds,
    parseSelectAll
};