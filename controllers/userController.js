const User = require('../models/User');
const District = require('../models/District');
const bcrypt = require('bcryptjs');
const createHttpError = require('../utils/createHttpError');
const isObjectIdString = require('../utils/isObjectIdString');


// The district's city is the user's registered home city. It is used by the
// Business Owner Analytics (locals vs. visitors), never the GPS location.
const assertDistrictExists = async (districtId) => {
    if (!isObjectIdString(districtId)) {
        throw createHttpError(
            'district must be a valid district id or null.',
            422
        );
    }

    const districtExists = await District.exists({ _id: districtId });

    if (!districtExists) {
        throw createHttpError('District not found', 404);
    }
};

// Get my profile
exports.getMyProfile = async (req, res, next) => {
    try {
        const user = await User.findById(req.userId)
            .select('-password -resetPasswordToken -resetPasswordExpires');

        if (!user) {
            const error = new Error('User not found');
            error.statusCode = 404;
            throw error;
        }

        res.status(200).json(user);

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// Update my profile
exports.updateMyProfile = async (req, res, next) => {
    try {
        const {
            fullName,
            phoneNumbers,
            district

        } = req.body ?? {};

        const user = await User.findById(req.userId);

        if (!user) {
            const error = new Error('User not found');
            error.statusCode = 404;
            throw error;
        }

        if (fullName !== undefined) {
            user.fullName = fullName;
        }

        if (phoneNumbers !== undefined) {
            user.phoneNumbers = phoneNumbers;
        }
        // null removes the home city.
        if (district !== undefined) {
            if (district !== null) {
                await assertDistrictExists(district);
            }

            user.district = district;
        }
        await user.save();

        res.status(200).json({
            message: 'Profile updated successfully',
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                phoneNumbers: user.phoneNumbers,
                district: user.district,
                location: user.location,
                profilePicture: user.profilePicture,
                points: user.points
            }
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};

exports.updateFcmToken = async (req, res, next) => {
    try {
        const { fcmToken } = req.body;

        if (!fcmToken || typeof fcmToken !== 'string') {
            const error = new Error('A valid FCM token string is required');
            error.statusCode = 422;
            throw error;
        }

        const user = await User.findByIdAndUpdate(
            req.userId,
            {
                fcmToken: fcmToken
            },
            {
                new: true
            }
        );

        if (!user) {
            const error = new Error('User not found');
            error.statusCode = 404;
            throw error;
        }

        res.status(200).json({
            message: 'FCM token updated successfully'
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};
exports.updateLocation = async (req, res, next) => {
    try {
        const {
            latitude,
            longitude
        } = req.body;

        if (
            latitude === undefined ||
            longitude === undefined
        ) {
            const error = new Error(
                'Latitude and longitude are required'
            );

            error.statusCode = 422;
            throw error;
        }

        if (
            typeof latitude !== 'number' ||
            typeof longitude !== 'number'
        ) {
            const error = new Error(
                'Latitude and longitude must be numbers'
            );

            error.statusCode = 422;
            throw error;
        }

        if (
            latitude < -90 ||
            latitude > 90
        ) {
            const error = new Error(
                'Invalid latitude'
            );

            error.statusCode = 422;
            throw error;
        }

        if (
            longitude < -180 ||
            longitude > 180
        ) {
            const error = new Error(
                'Invalid longitude'
            );

            error.statusCode = 422;
            throw error;
        }

        const user = await User.findByIdAndUpdate(
            req.userId,
            {
                location: {
                    type: 'Point',
                    coordinates: [
                        longitude,
                        latitude
                    ]
                }
            },
            {
                new: true
            }
        ).select('-password');

        if (!user) {
            const error = new Error('User not found');
            error.statusCode = 404;
            throw error;
        }

        res.status(200).json({
            message: 'Location updated successfully',
            location: user.location
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};