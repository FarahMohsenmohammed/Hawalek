const express = require('express');

const router = express.Router();

const {
    createCategory,
    getCategories,
    deleteCategory
} = require('../controllers/categoryController');

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

router.get('/', getCategories);

router.post(
    '/',
    isAuth,
    authorize('admin'),
    createCategory
);

router.delete(
    '/:id',
    isAuth,
    authorize('admin'),
    deleteCategory
);

module.exports = router;