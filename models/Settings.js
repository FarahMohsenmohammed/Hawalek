const mongoose = require('mongoose');

// This is meant to hold exactly one document - a set of app-wide settings
// the admin can tune without a code deploy. New settings can be added as
// fields here as the app grows.
const settingsSchema = new mongoose.Schema({

    subscriptionExpiryWarningDays: {
        type: Number,
        default: 10,
        min: 1,
        max: 90
    }

}, { timestamps: true });

// Fetches the single settings document, creating it with defaults the
// first time it's needed. Using findOneAndUpdate with upsert makes this
// safe even if two requests call it at the exact same moment - Mongo
// will not create two documents.
settingsSchema.statics.getSingleton = async function () {
    return this.findOneAndUpdate(
        {},
        { $setOnInsert: {} },
        { new: true, upsert: true }
    );
};

module.exports = mongoose.model('Settings', settingsSchema);