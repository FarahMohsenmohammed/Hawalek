const User = require('../models/User');
const bcrypt = require('bcryptjs');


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
            phoneNumbers
        } = req.body;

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

        await user.save();

        res.status(200).json({
            message: 'Profile updated successfully',
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                phoneNumbers: user.phoneNumbers,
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