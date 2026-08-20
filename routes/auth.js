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

const createUpload =
    require('../config/cloudinary');

const profileUpload =
    createUpload('profile-images');

const isAuth =
    require('../middleware/isAuth');


// ==========================================
// LOCAL AUTH
// ==========================================

router.post(
    '/signup',
    signup
);

router.post(
    '/login',
    login
);


// ==========================================
// ADMIN AUTH
// ==========================================

router.post(
    '/admin/login',
    adminLogin
);


// ==========================================
// PASSWORD
// ==========================================

router.post(
    '/forgot-password',
    forgotPassword
);

router.post(
    '/reset-password',
    resetPassword
);


// ==========================================
// SOCIAL LOGIN
// ==========================================

router.post(
    '/google',
    googleAuth
);

router.post(
    '/facebook',
    facebookAuth
);

router.post(
    '/apple',
    appleAuth
);


// ==========================================
// PROFILE
// ==========================================

router.patch(
    '/profile-picture',
    isAuth,
    profileUpload.single('image'),
    updateProfilePicture
);


module.exports = router;