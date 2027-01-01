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

// NOTE: `tokenVersion` is included in the JWT so that a password reset
// (or any other "kill all existing sessions" action) can invalidate every
// previously-issued token by bumping this number on the user document.
// Your auth middleware should verify decoded.tokenVersion === user.tokenVersion.
const generateJwt = (user) => {
    return jwt.sign(
        {
            userId: user._id.toString(),
            role: user.role,
            tokenVersion: user.tokenVersion || 0
        },
        process.env.JWT_SECRET,
        {
            expiresIn: '30d'
        }
    );
};

const normalizeEmail = (email) => (email || '').trim().toLowerCase();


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
    }

    // NOTE: removed `tls: { rejectUnauthorized: false }`.
    // Disabling certificate validation exposes password-reset emails
    // (and any other mail sent through this transporter) to MITM attacks.
    // If you hit a self-signed cert issue in a specific dev environment,
    // scope the override to that environment only - never in production.
});


// ==========================================
// SIGNUP
// ==========================================
// Explorer / Owner only
// Admin cannot register from this endpoint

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
        phoneNumbers,
        password,
        role
    } = req.body;

    const email = normalizeEmail(req.body.email);

    try {

        // ==========================================
        // VALIDATE ROLE
        // ==========================================

        const userRole = role || 'explorer';

        if (!['explorer', 'owner'].includes(userRole)) {

            const error = new Error(
                'You can only register as explorer or owner.'
            );

            error.statusCode = 403;

            throw error;
        }


        // ==========================================
        // CHECK EMAIL
        // ==========================================

        const existingUser = await User.findOne({
            email
        });

        if (existingUser) {

            const error = new Error(
                'Email already registered.'
            );

            error.statusCode = 409;

            throw error;
        }


        // ==========================================
        // HASH PASSWORD
        // ==========================================

        const hashedPassword = await bcrypt.hash(
            password,
            12
        );


        // ==========================================
        // CREATE USER
        // ==========================================

        const user = await User.create({

            fullName,

            email,

            phoneNumbers,

            password: hashedPassword,

            role: userRole,

            authProvider: 'local',

            tokenVersion: 0
        });


        // ==========================================
        // RESPONSE
        // ==========================================

        res.status(201).json({

            message: 'User created successfully.',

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
// LOGIN
// ==========================================
// Explorer / Owner only
// Admin must use /admin/login

exports.login = async (req, res, next) => {

    const email = normalizeEmail(req.body.email);
    const { password } = req.body;

    try {

        // ==========================================
        // FIND USER
        // ==========================================

        const user = await User
            .findOne({ email })
            .select('+password');

        // Use one generic message for "no such user" and "wrong password"
        // so a caller can't use this endpoint to enumerate registered emails.
        const invalidCredentialsError = () => {
            const error = new Error('Invalid email or password.');
            error.statusCode = 401;
            return error;
        };

        if (!user) {
            throw invalidCredentialsError();
        }


        // ==========================================
        // ADMIN CANNOT USE NORMAL LOGIN
        // ==========================================

        if (user.role === 'admin') {

            const error = new Error(
                'Admin must login through the admin login.'
            );

            error.statusCode = 403;

            throw error;
        }


        // ==========================================
        // CHECK PASSWORD FIRST
        // ==========================================
        // Verify the credential before revealing anything about account
        // state (e.g. "not active"), so a wrong-password attempt can't be
        // used to fingerprint whether a disabled account exists.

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
            throw invalidCredentialsError();
        }


        // ==========================================
        // CHECK STATUS
        // ==========================================

        if (user.status !== 'active') {

            const error = new Error(
                'Account is not active.'
            );

            error.statusCode = 403;

            throw error;
        }


        // ==========================================
        // GENERATE TOKEN
        // ==========================================

        const token = generateJwt(user);


        // ==========================================
        // RESPONSE
        // ==========================================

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
// ADMIN LOGIN
// ==========================================
// Admin only
// Admin account must already exist in DB

exports.adminLogin = async (req, res, next) => {

    const email = normalizeEmail(req.body.email);
    const { password } = req.body;

    try {

        // ==========================================
        // FIND USER
        // ==========================================

        const user = await User
            .findOne({ email })
            .select('+password');

        const invalidAdminCredentialsError = () => {
            const error = new Error('Invalid admin credentials.');
            error.statusCode = 401;
            return error;
        };

        if (!user) {
            throw invalidAdminCredentialsError();
        }


        // ==========================================
        // CHECK ADMIN ROLE
        // ==========================================

        if (user.role !== 'admin') {

            const error = new Error(
                'Access denied. Admin account required.'
            );

            error.statusCode = 403;

            throw error;
        }


        // ==========================================
        // CHECK PASSWORD FIRST
        // ==========================================

        if (!user.password) {

            const error = new Error(
                'Admin account does not have a password.'
            );

            error.statusCode = 400;

            throw error;
        }


        const isEqual = await bcrypt.compare(
            password,
            user.password
        );


        if (!isEqual) {
            throw invalidAdminCredentialsError();
        }


        // ==========================================
        // CHECK STATUS
        // ==========================================

        if (user.status !== 'active') {

            const error = new Error(
                'Admin account is not active.'
            );

            error.statusCode = 403;

            throw error;
        }


        // ==========================================
        // GENERATE ADMIN TOKEN
        // ==========================================

        const token = generateJwt(user);


        // ==========================================
        // RESPONSE
        // ==========================================

        res.status(200).json({

            message: 'Admin login successful.',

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

        const email = normalizeEmail(req.body.email);

        const user = await User.findOne({
            email
        });

        // Always respond with the same generic message whether or not the
        // account exists, so this endpoint can't be used to enumerate
        // which emails are registered. Only actually send the email if a
        // matching, local (non-social) account was found.
        const genericResponse = () => res.status(200).json({
            message: 'If an account with that email exists, a reset link has been sent.'
        });

        if (!user || !user.password) {
            return genericResponse();
        }


        // ==========================================
        // GENERATE RESET TOKEN
        // ==========================================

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


        // ==========================================
        // RESET URL
        // ==========================================

        const resetUrl =
            `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;


        // ==========================================
        // SEND EMAIL
        // ==========================================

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


        return genericResponse();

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
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        const error = new Error('Validation failed.');
        error.statusCode = 422;
        error.data = errors.array();
        return next(error);
    }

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


        // ==========================================
        // HASH TOKEN
        // ==========================================

        const hashedToken = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');


        // ==========================================
        // FIND USER
        // ==========================================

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


        // ==========================================
        // UPDATE PASSWORD
        // ==========================================

        user.password = await bcrypt.hash(
            newPassword,
            12
        );

        user.resetPasswordToken = null;

        user.resetPasswordExpires = null;

        // Invalidate every JWT issued before this point (e.g. a token
        // stolen before the reset) by bumping the token version. Your
        // auth middleware must check decoded.tokenVersion === user.tokenVersion.
        user.tokenVersion = (user.tokenVersion || 0) + 1;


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


        // ==========================================
        // VERIFY GOOGLE TOKEN
        // ==========================================

        const ticket =
            await googleClient.verifyIdToken({

                idToken,

                audience:
                    process.env.GOOGLE_CLIENT_ID

            });


        const payload =
            ticket.getPayload();


        const {
            sub: googleId,
            email: rawEmail,
            email_verified,
            name,
            picture
        } = payload;

        const email = normalizeEmail(rawEmail);


        if (!googleId || !email) {

            const error = new Error(
                'Invalid Google account.'
            );

            error.statusCode = 401;

            throw error;
        }

        // Only trust the email for account linking if Google has verified
        // it. Otherwise a Google account with an unverified email could be
        // used to take over an existing local/social account on that email.
        if (!email_verified) {

            const error = new Error(
                'Google account email is not verified.'
            );

            error.statusCode = 401;

            throw error;
        }


        // ==========================================
        // FIND USER
        // ==========================================

        let user = await User.findOne({
            googleId
        });


        if (!user) {

            user = await User.findOne({
                email
            });
        }


        // ==========================================
        // EXISTING ADMIN CANNOT USE GOOGLE LOGIN
        // ==========================================

        if (user && user.role === 'admin') {

            const error = new Error(
                'Admin must login through the admin login.'
            );

            error.statusCode = 403;

            throw error;
        }


        // ==========================================
        // NEW USER
        // ==========================================

        if (!user) {

            user = await User.create({

                fullName:
                    name || 'Google User',

                email,

                googleId,

                authProvider: 'google',

                profilePicture:
                    picture || '',

                role: 'explorer',

                tokenVersion: 0

            });

        }


        // ==========================================
        // EXISTING USER
        // ==========================================

        else {

            if (!user.googleId) {
                user.googleId = googleId;
            }


            if (
                !user.profilePicture &&
                picture
            ) {
                user.profilePicture = picture;
            }


            await user.save();
        }


        // ==========================================
        // CHECK STATUS
        // ==========================================

        if (user.status !== 'active') {

            const error = new Error(
                'Account is not active.'
            );

            error.statusCode = 403;

            throw error;
        }


        // ==========================================
        // GENERATE TOKEN
        // ==========================================

        const token = generateJwt(user);


        res.status(200).json({

            message:
                'Google login successful.',

            token,

            userId:
                user._id.toString(),

            role:
                user.role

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

exports.facebookAuth = async (
    req,
    res,
    next
) => {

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


        // ==========================================
        // VERIFY TOKEN BELONGS TO OUR APP
        // ==========================================
        // Calling /me with a Facebook access token only proves the token is
        // valid for *some* app - not necessarily yours. Without this check
        // an attacker can obtain any valid Facebook access token (e.g. from
        // a totally unrelated app) and use it to log into this API as that
        // Facebook user. debug_token confirms the token's `app_id` matches
        // FACEBOOK_APP_ID before we trust it.

        const appAccessToken =
            `${process.env.FACEBOOK_APP_ID}|${process.env.FACEBOOK_APP_SECRET}`;

        const debugResponse = await axios.get(
            'https://graph.facebook.com/debug_token',
            {
                params: {
                    input_token: accessToken,
                    access_token: appAccessToken
                }
            }
        );

        const tokenData = debugResponse.data && debugResponse.data.data;

        if (
            !tokenData ||
            !tokenData.is_valid ||
            String(tokenData.app_id) !== String(process.env.FACEBOOK_APP_ID)
        ) {

            const error = new Error(
                'Invalid Facebook access token.'
            );

            error.statusCode = 401;

            throw error;
        }


        // ==========================================
        // FETCH PROFILE
        // ==========================================

        const fbResponse =
            await axios.get(
                'https://graph.facebook.com/me',
                {
                    params: {
                        fields:
                            'id,name,email,picture',

                        access_token:
                            accessToken
                    }
                }
            );


        const {
            id: facebookId,
            name,
            email: rawEmail,
            picture
        } = fbResponse.data;

        const email = rawEmail ? normalizeEmail(rawEmail) : null;


        if (!facebookId) {

            const error = new Error(
                'Invalid Facebook account.'
            );

            error.statusCode = 401;

            throw error;
        }


        // ==========================================
        // FIND USER
        // ==========================================

        let user =
            await User.findOne({
                facebookId
            });


        if (!user && email) {

            user =
                await User.findOne({
                    email
                });
        }


        // ==========================================
        // EXISTING ADMIN CANNOT USE FACEBOOK
        // ==========================================

        if (user && user.role === 'admin') {

            const error = new Error(
                'Admin must login through the admin login.'
            );

            error.statusCode = 403;

            throw error;
        }


        // ==========================================
        // NEW USER
        // ==========================================

        if (!user) {

            user = await User.create({

                fullName:
                    name || 'Facebook User',

                email:
                    email ||
                    `${facebookId}@facebook.local`,

                facebookId,

                authProvider:
                    'facebook',

                profilePicture:
                    picture?.data?.url || '',

                role:
                    'explorer',

                tokenVersion: 0

            });

        }


        // ==========================================
        // EXISTING USER
        // ==========================================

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


        // ==========================================
        // CHECK STATUS
        // ==========================================

        if (user.status !== 'active') {

            const error = new Error(
                'Account is not active.'
            );

            error.statusCode = 403;

            throw error;
        }


        // ==========================================
        // GENERATE TOKEN
        // ==========================================

        const token =
            generateJwt(user);


        res.status(200).json({

            message:
                'Facebook login successful.',

            token,

            userId:
                user._id.toString(),

            role:
                user.role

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

exports.appleAuth = async (
    req,
    res,
    next
) => {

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


        // ==========================================
        // VERIFY APPLE TOKEN
        // ==========================================

        const appleData =
            await appleSignin.verifyIdToken(
                identityToken,
                {
                    audience:
                        process.env.APPLE_CLIENT_ID,

                    ignoreExpiration:
                        false
                }
            );


        const {
            sub: appleId,
            email: rawEmail
        } = appleData;

        const email = rawEmail ? normalizeEmail(rawEmail) : null;


        if (!appleId) {

            const error = new Error(
                'Invalid Apple identity token.'
            );

            error.statusCode = 401;

            throw error;
        }


        // ==========================================
        // FIND USER
        // ==========================================

        let user =
            await User.findOne({
                appleId
            });


        if (!user && email) {

            user =
                await User.findOne({
                    email
                });
        }


        // ==========================================
        // EXISTING ADMIN CANNOT USE APPLE
        // ==========================================

        if (user && user.role === 'admin') {

            const error = new Error(
                'Admin must login through the admin login.'
            );

            error.statusCode = 403;

            throw error;
        }


        // ==========================================
        // NEW USER
        // ==========================================

        if (!user) {

            user = await User.create({

                fullName:
                    fullName || 'Apple User',

                email:
                    email ||
                    `${appleId}@apple.local`,

                appleId,

                authProvider:
                    'apple',

                role:
                    'explorer',

                tokenVersion: 0

            });

        }


        // ==========================================
        // EXISTING USER
        // ==========================================

        else {

            if (!user.appleId) {
                user.appleId = appleId;
            }


            await user.save();
        }


        // ==========================================
        // CHECK STATUS
        // ==========================================

        if (user.status !== 'active') {

            const error = new Error(
                'Account is not active.'
            );

            error.statusCode = 403;

            throw error;
        }


        // ==========================================
        // GENERATE TOKEN
        // ==========================================

        const token =
            generateJwt(user);


        res.status(200).json({

            message:
                'Apple login successful.',

            token,

            userId:
                user._id.toString(),

            role:
                user.role

        });

    } catch (err) {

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

        // ==========================================
        // CHECK FILE
        // ==========================================

        if (!req.file) {

            const error = new Error(
                'No image uploaded.'
            );

            error.statusCode = 422;

            throw error;
        }


        // ==========================================
        // UPDATE USER
        // ==========================================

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


        // ==========================================
        // RESPONSE
        // ==========================================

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