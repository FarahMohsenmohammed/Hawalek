const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    fullName: {
        type: String,
        trim: true,
        default: ''
    },

    email: {
        type: String,
        required: true,
        unique: true
    },

    phoneNumbers: {
        type: [String],
        default: []
    },
    district: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'District',
        default: null
    },

    password: {
        type: String,
        select: false
    },

    authProvider: {
        type: String,
        enum: ['local', 'google', 'facebook', 'apple'],
        default: 'local'
    },

    googleId: {
        type: String,
        default: null
    },

    facebookId: {
        type: String,
        default: null
    },

    appleId: {
        type: String,
        default: null
    },

    resetPasswordToken: {
        type: String,
        default: null
    },

    resetPasswordExpires: {
        type: Date,
        default: null
    },

    // Bumped whenever every existing JWT for this user should be
    // invalidated at once (password reset, admin-forced logout, account
    // compromise, etc). The isAuth middleware compares this against the
    // tokenVersion baked into the JWT payload and rejects mismatches.
    tokenVersion: {
        type: Number,
        default: 0
    },

    role: {
        type: String,
        enum: ['explorer', 'owner', 'admin'],
        required: true
    },

    status: {
        type: String,
        enum: ['active', 'flagged', 'suspended', 'banned'],
        default: 'active'
    },

    profilePicture: {
        type: String,
        default: ''
    },

    fcmToken: {
        type: String,
        default: null
    },

    points: {
        type: Number,
        default: 0
    },

    // Live GPS location
    location: {
        type: {
            type: String,
            enum: ['Point'],
            default: 'Point'
        },

        coordinates: {
            type: [Number],
            default: [0, 0]
        }
    }

}, {
    timestamps: true
});

// Required for nearby location queries
userSchema.index({
    location: '2dsphere'
});

module.exports = mongoose.model('User', userSchema);