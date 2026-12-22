const mongoose = require('mongoose');

// One search made by an explorer. It belongs to the user account (not to the
// device), so it is available on every device the user logs in from.
const recentSearchSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },

        // What the user typed, trimmed. Shown as it was typed.
        query: {
            type: String,
            required: true,
            trim: true
        },

        // Lower case copy, used to find the same search written differently
        // ("Coffee" and "coffee" are the same search).
        normalizedQuery: {
            type: String,
            required: true
        }
    },
    { timestamps: true }
);

// Recent searches of one user, newest first.
recentSearchSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('RecentSearch', recentSearchSchema);
