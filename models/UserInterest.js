const mongoose = require('mongoose');

const userInterestSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },

    category: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Category',
        required: true
    }

}, {
    timestamps: true
});


// User cannot add the same category twice
userInterestSchema.index(
    { user: 1, category: 1 },
    { unique: true }
);

module.exports = mongoose.model('UserInterest', userInterestSchema);