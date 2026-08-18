const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    fullName: {
        type: String,
        required: true
    },

    email: {
        type: String,
        required: true,
        unique: true
    },

    phoneNumbers: {
        type: [String],
        validate: v => v.length > 0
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
            default: undefined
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