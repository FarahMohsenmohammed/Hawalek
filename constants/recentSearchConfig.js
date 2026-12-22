// Rules of the recent searches of an explorer.
const RECENT_SEARCH = Object.freeze({
    // Longest search text that is stored.
    maxQueryLength: 100,
    // Only the newest searches of a user are kept.
    maxPerUser: 20
});

module.exports = {
    RECENT_SEARCH
};
