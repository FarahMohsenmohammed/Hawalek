const RecentSearch = require('../models/RecentSearch');
const createHttpError = require('../utils/createHttpError');
const { RECENT_SEARCH } = require('../constants/recentSearchConfig');

// Returns the cleaned search text, or null when there is nothing to save.
const cleanQuery = (value) => {
    if (typeof value !== 'string') {
        return null;
    }

    // Collapse inner spaces so "cafe   nile" and "cafe nile" are the same.
    const query = value.trim().replace(/\s+/g, ' ');

    return query ? query : null;
};

// ==========================================
// SAVE
// ==========================================

// Saves one search of the user. Searching the same text again does not create
// a duplicate: the old record is replaced by a new one, so it moves to the top.
// Only the newest RECENT_SEARCH.maxPerUser searches are kept.
const saveRecentSearch = async (userId, rawQuery) => {
    const query = cleanQuery(rawQuery);

    if (!query) {
        throw createHttpError('Search query is required.', 400);
    }

    if (query.length > RECENT_SEARCH.maxQueryLength) {
        throw createHttpError(
            `Search query must be at most ${RECENT_SEARCH.maxQueryLength} characters.`,
            400
        );
    }

    const normalizedQuery = query.toLowerCase();

    await RecentSearch.deleteMany({ user: userId, normalizedQuery });

    const recentSearch = await RecentSearch.create({
        user: userId,
        query,
        normalizedQuery
    });

    // Remove everything older than the newest searches that are kept.
    const oldSearches = await RecentSearch.find({ user: userId })
        .sort({ createdAt: -1, _id: -1 })
        .skip(RECENT_SEARCH.maxPerUser)
        .select('_id')
        .lean();

    if (oldSearches.length > 0) {
        await RecentSearch.deleteMany({
            user: userId,
            _id: { $in: oldSearches.map(search => search._id) }
        });
    }

    return recentSearch;
};

// Used when a search is made from the places search. It never throws, so a
// problem with the history can never break the search itself.
const trackSearch = async (userId, rawQuery) => {
    try {
        if (!cleanQuery(rawQuery)) {
            return null;
        }

        return await saveRecentSearch(userId, rawQuery);
    } catch (error) {
        console.error('[RecentSearch] Could not save search:', error.message);
        return null;
    }
};

// ==========================================
// GET
// ==========================================

// Recent searches of the user, newest first.
const getRecentSearches = (userId) =>
    RecentSearch.find({ user: userId })
        .sort({ createdAt: -1, _id: -1 })
        .limit(RECENT_SEARCH.maxPerUser)
        .select('query createdAt')
        .lean();

// ==========================================
// CLEAR
// ==========================================

// Permanently deletes all the searches of the user. Returns how many.
const clearRecentSearches = async (userId) => {
    const { deletedCount } = await RecentSearch.deleteMany({ user: userId });

    return deletedCount;
};

module.exports = {
    saveRecentSearch,
    trackSearch,
    getRecentSearches,
    clearRecentSearches
};
