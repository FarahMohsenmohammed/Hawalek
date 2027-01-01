const express = require('express');
const router = express.Router();

const {
    signup,
    login,
    adminLogin,
    forgotPassword,
    resetPassword,
    googleAuth,
    facebookAuth,
    appleAuth,
    updateProfilePicture
} = require('../controllers/authController');

const createUpload = require('../config/cloudinary');
const profileUpload = createUpload('profile-images');
const isAuth = require('../middleware/isAuth');
const { signupRules, resetPasswordRules } = require('../middleware/validators');

/**
 * @swagger
 * tags:
 *   name: Auth
 *   description: Signup, login, password reset, and social login
 */

/**
 * @swagger
 * /auth/signup:
 *   post:
 *     summary: Register a new explorer or owner
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               fullName:
 *                 type: string
 *                 example: Ahmed Mostafa
 *               email:
 *                 type: string
 *                 example: ahmed@example.com
 *               phoneNumbers:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["01012345678"]
 *               password:
 *                 type: string
 *                 example: "123456"
 *               role:
 *                 type: string
 *                 enum: [explorer, owner]
 *                 example: explorer
 *     responses:
 *       201:
 *         description: User created successfully
 *       409:
 *         description: Email already registered
 */
router.post('/signup', signupRules, signup);

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Login as explorer or owner
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 example: ahmed@example.com
 *               password:
 *                 type: string
 *                 example: "123456"
 *     responses:
 *       200:
 *         description: Login successful, returns JWT token
 *       401:
 *         description: Invalid email or password
 */
router.post('/login', login);

/**
 * @swagger
 * /auth/admin/login:
 *   post:
 *     summary: Login as admin
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Admin login successful
 *       403:
 *         description: Access denied - admin account required
 */
router.post('/admin/login', adminLogin);

/**
 * @swagger
 * /auth/forgot-password:
 *   post:
 *     summary: Request a password reset email
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *     responses:
 *       200:
 *         description: Generic confirmation message (does not reveal if email exists)
 */
router.post('/forgot-password', forgotPassword);

/**
 * @swagger
 * /auth/reset-password:
 *   post:
 *     summary: Reset password using the emailed token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, newPassword]
 *             properties:
 *               token:
 *                 type: string
 *               newPassword:
 *                 type: string
 *     responses:
 *       200:
 *         description: Password reset successful
 *       400:
 *         description: Token invalid or expired
 */
router.post('/reset-password',resetPasswordRules, resetPassword);

/**
 * @swagger
 * /auth/google:
 *   post:
 *     summary: Login or signup with Google
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [idToken]
 *             properties:
 *               idToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Google login successful
 */
router.post('/google', googleAuth);

/**
 * @swagger
 * /auth/facebook:
 *   post:
 *     summary: Login or signup with Facebook
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [accessToken]
 *             properties:
 *               accessToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Facebook login successful
 */
router.post('/facebook', facebookAuth);

/**
 * @swagger
 * /auth/apple:
 *   post:
 *     summary: Login or signup with Apple
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [identityToken]
 *             properties:
 *               identityToken:
 *                 type: string
 *               fullName:
 *                 type: string
 *     responses:
 *       200:
 *         description: Apple login successful
 */
router.post('/apple', appleAuth);

/**
 * @swagger
 * /auth/profile-picture:
 *   patch:
 *     summary: Upload/update the logged-in user's profile picture
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Profile picture updated successfully
 *       422:
 *         description: No image uploaded
 */
router.patch(
    '/profile-picture',
    isAuth,
    profileUpload.single('image'),
    updateProfilePicture
);

module.exports = router;