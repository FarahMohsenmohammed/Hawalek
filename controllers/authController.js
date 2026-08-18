const { validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const axios = require('axios');
const { OAuth2Client } = require('google-auth-library');
const appleSignin = require('apple-signin-auth');

const User = require('../models/User');


// ==========================================
// HELPERS
// ==========================================

const generateJwt = (user) => {
    return jwt.sign(
        {
            userId: user._id.toString(),
            role: user.role
        },
        process.env.JWT_SECRET,
        {
            expiresIn: '30d'
        }
    );
};


// ==========================================
// EMAIL CONFIG
// ==========================================

const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    },
    tls: {
        rejectUnauthorized: false
    }
});


// ==========================================
// SIGNUP
// ==========================================

exports.signup = async (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        const error = new Error('Validation failed.');
        error.statusCode = 422;
        error.data = errors.array();
        return next(error);
    }

    const {
        fullName,
        email,
        phoneNumbers,
        password,
        role
    } = req.body;

    try {
        const existingUser = await User.findOne({ email });

        if (existingUser) {
            const error = new Error('Email already registered.');
            error.statusCode = 409;
            throw error;
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const user = await User.create({
            fullName,
            email,
            phoneNumbers,
            password: hashedPassword,
            role: role || 'explorer',
            authProvider: 'local'
        });

        res.status(201).json({
            message: 'User created successfully.',
            userId: user._id.toString()
        });

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// LOGIN
// ==========================================

exports.login = async (req, res, next) => {
    const {
        email,
        password
    } = req.body;

    try {
        const user = await User.findOne({ email }).select('+password');

        if (!user) {
            const error = new Error(
                'A user with this email could not be found.'
            );
            error.statusCode = 401;
            throw error;
        }

        if (user.status !== 'active') {
            const error = new Error(
                'Account is not active.'
            );
            error.statusCode = 403;
            throw error;
        }

        if (!user.password) {
            const error = new Error(
                'This account does not have a password. Please login using your social account.'
            );
            error.statusCode = 400;
            throw error;
        }

        const isEqual = await bcrypt.compare(
            password,
            user.password
        );

        if (!isEqual) {
            const error = new Error('Wrong password!');
            error.statusCode = 401;
            throw error;
        }

        const token = generateJwt(user);

        res.status(200).json({
            message: 'Login successful.',
            token,
            userId: user._id.toString(),
            role: user.role
        });

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// FORGOT PASSWORD
// ==========================================

exports.forgotPassword = async (req, res, next) => {
    try {
        const {
            email
        } = req.body;

        const user = await User.findOne({ email });

        if (!user) {
            const error = new Error(
                'No user with this email.'
            );
            error.statusCode = 404;
            throw error;
        }

        const resetToken = crypto
            .randomBytes(32)
            .toString('hex');

        user.resetPasswordToken = crypto
            .createHash('sha256')
            .update(resetToken)
            .digest('hex');

        user.resetPasswordExpires =
            Date.now() + 15 * 60 * 1000;

        await user.save();

        const resetUrl =
            `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;

        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: user.email,
            subject: 'Password Reset - AroundU',
            html: `
                <p>
                    Click the link below to reset your password.
                </p>

                <p>
                    This link is valid for 15 minutes.
                </p>

                <a href="${resetUrl}">
                    Reset Password
                </a>
            `
        });

        res.status(200).json({
            message: 'Reset link sent to email.'
        });

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// RESET PASSWORD
// ==========================================

exports.resetPassword = async (req, res, next) => {
    try {
        const {
            token,
            newPassword
        } = req.body;

        if (!token || !newPassword) {
            const error = new Error(
                'Token and new password are required.'
            );
            error.statusCode = 400;
            throw error;
        }

        const hashedToken = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        const user = await User.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpires: {
                $gt: Date.now()
            }
        });

        if (!user) {
            const error = new Error(
                'Token invalid or expired.'
            );
            error.statusCode = 400;
            throw error;
        }

        user.password = await bcrypt.hash(
            newPassword,
            12
        );

        user.resetPasswordToken = null;
        user.resetPasswordExpires = null;

        await user.save();

        res.status(200).json({
            message: 'Password reset successful.'
        });

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// GOOGLE LOGIN
// ==========================================

const googleClient = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID
);

exports.googleAuth = async (req, res, next) => {
    try {
        const {
            idToken
        } = req.body;

        if (!idToken) {
            const error = new Error(
                'Google ID token is required.'
            );
            error.statusCode = 400;
            throw error;
        }

        const ticket = await googleClient.verifyIdToken({
            idToken,
            audience: process.env.GOOGLE_CLIENT_ID
        });

        const payload = ticket.getPayload();

        const {
            sub: googleId,
            email,
            name,
            picture
        } = payload;

        if (!googleId || !email) {
            const error = new Error(
                'Invalid Google account.'
            );
            error.statusCode = 401;
            throw error;
        }

        let user = await User.findOne({
            googleId
        });

        if (!user) {
            user = await User.findOne({
                email
            });
        }

        // New user
        if (!user) {
            user = await User.create({
                fullName: name || 'Google User',
                email,
                googleId,
                authProvider: 'google',
                profilePicture: picture || '',
                role: 'explorer'
            });
        }

        // Existing user
        else {
            if (!user.googleId) {
                user.googleId = googleId;
            }

            if (!user.profilePicture && picture) {
                user.profilePicture = picture;
            }

            await user.save();
        }

        if (user.status !== 'active') {
            const error = new Error(
                'Account is not active.'
            );
            error.statusCode = 403;
            throw error;
        }

        const token = generateJwt(user);

        res.status(200).json({
            message: 'Google login successful.',
            token,
            userId: user._id.toString(),
            role: user.role
        });

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// FACEBOOK LOGIN
// ==========================================

exports.facebookAuth = async (req, res, next) => {
    try {
        const {
            accessToken
        } = req.body;

        if (!accessToken) {
            const error = new Error(
                'Facebook access token is required.'
            );
            error.statusCode = 400;
            throw error;
        }

        const fbResponse = await axios.get(
            'https://graph.facebook.com/me',
            {
                params: {
                    fields: 'id,name,email,picture',
                    access_token: accessToken
                }
            }
        );

        const {
            id: facebookId,
            name,
            email,
            picture
        } = fbResponse.data;

        if (!facebookId) {
            const error = new Error(
                'Invalid Facebook account.'
            );
            error.statusCode = 401;
            throw error;
        }

        let user = await User.findOne({
            facebookId
        });

        if (!user && email) {
            user = await User.findOne({
                email
            });
        }

        // New user
        if (!user) {
            user = await User.create({
                fullName: name || 'Facebook User',
                email:
                    email ||
                    `${facebookId}@facebook.local`,
                facebookId,
                authProvider: 'facebook',
                profilePicture:
                    picture?.data?.url || '',
                role: 'explorer'
            });
        }

        // Existing user
        else {
            if (!user.facebookId) {
                user.facebookId = facebookId;
            }

            if (
                !user.profilePicture &&
                picture?.data?.url
            ) {
                user.profilePicture =
                    picture.data.url;
            }

            await user.save();
        }

        if (user.status !== 'active') {
            const error = new Error(
                'Account is not active.'
            );
            error.statusCode = 403;
            throw error;
        }

        const token = generateJwt(user);

        res.status(200).json({
            message: 'Facebook login successful.',
            token,
            userId: user._id.toString(),
            role: user.role
        });

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// APPLE LOGIN
// ==========================================

exports.appleAuth = async (req, res, next) => {
    try {
        const {
            identityToken,
            fullName
        } = req.body;

        if (!identityToken) {
            const error = new Error(
                'Apple identity token is required.'
            );
            error.statusCode = 400;
            throw error;
        }

        const appleData =
            await appleSignin.verifyIdToken(
                identityToken,
                {
                    audience:
                        process.env.APPLE_CLIENT_ID,
                    ignoreExpiration: false
                }
            );

        const {
            sub: appleId,
            email
        } = appleData;

        if (!appleId) {
            const error = new Error(
                'Invalid Apple identity token.'
            );
            error.statusCode = 401;
            throw error;
        }

        let user = await User.findOne({
            appleId
        });

        if (!user && email) {
            user = await User.findOne({
                email
            });
        }

        // New user
        if (!user) {
            user = await User.create({
                fullName:
                    fullName || 'Apple User',
                email:
                    email ||
                    `${appleId}@apple.local`,
                appleId,
                authProvider: 'apple',
                role: 'explorer'
            });
        }

        // Existing user
        else {
            if (!user.appleId) {
                user.appleId = appleId;
            }

            await user.save();
        }

        if (user.status !== 'active') {
            const error = new Error(
                'Account is not active.'
            );
            error.statusCode = 403;
            throw error;
        }

        const token = generateJwt(user);

        res.status(200).json({
            message: 'Apple login successful.',
            token,
            userId: user._id.toString(),
            role: user.role
        });

    } catch (err) {
        console.log(err);

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// UPDATE PROFILE PICTURE
// ==========================================

exports.updateProfilePicture = async (
    req,
    res,
    next
) => {
    try {
        if (!req.file) {
            const error = new Error(
                'No image uploaded.'
            );
            error.statusCode = 422;
            throw error;
        }

        const user =
            await User.findByIdAndUpdate(
                req.userId,
                {
                    profilePicture:
                        req.file.path
                },
                {
                    new: true
                }
            );

        if (!user) {
            const error = new Error(
                'User not found.'
            );
            error.statusCode = 404;
            throw error;
        }

        res.status(200).json({
            message:
                'Profile picture updated successfully.',
            profilePicture:
                user.profilePicture
        });

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};