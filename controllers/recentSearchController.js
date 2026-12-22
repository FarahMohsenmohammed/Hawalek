const {
    saveRecentSearch,
    getRecentSearches,
    clearRecentSearches
} = require('../services/recentSearchService');

// The user always comes from the token (req.userId), never from the request
// body or the url, so a user can only reach their own history.

// ==========================================
// SAVE A SEARCH
// ==========================================

exports.saveSearch = async (req, res, next) => {
    try {
        const recentSearch = await saveRecentSearch(
            req.userId,
            req.body?.query
        );

        res.status(201).json({
            message: 'Search saved successfully',
            recentSearch: {
                _id: recentSearch._id,
                query: recentSearch.query,
                createdAt: recentSearch.createdAt
            }
        });
    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};

// ==========================================
// GET MY RECENT SEARCHES (newest first)
// ==========================================

exports.getMyRecentSearches = async (req, res, next) => {
    try {
        const recentSearches = await getRecentSearches(req.userId);

        res.status(200).json({
            count: recentSearches.length,
            recentSearches
        });
    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};

// ==========================================
// CLEAR ALL MY RECENT SEARCHES
// ==========================================

exports.clearMyRecentSearches = async (req, res, next) => {
    try {
        const deletedCount = await clearRecentSearches(req.userId);

        res.status(200).json({
            message: 'Recent searches cleared successfully',
            deletedCount
        });
    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};
