const express = require('express');
const router = express.Router();

const {
    createCategory,
    getCategories,
    updateCategory,
    deleteCategory
} = require('../controllers/categoryController');

const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

/**
 * @swagger
 * tags:
 *   name: Categories
 *   description: Place categories (Cafes, Restaurants, ...)
 */

/**
 * @swagger
 * /categories:
 *   get:
 *     summary: Get all categories
 *     tags: [Categories]
 *     responses:
 *       200:
 *         description: List of all categories
 */
router.get('/', getCategories);

/**
 * @swagger
 * /categories:
 *   post:
 *     summary: Create a new category (Admin only)
 *     tags: [Categories]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *                 example: Cafes
 *               icon:
 *                 type: string
 *                 example: coffee-icon
 *               minVisitDurationMinutes:
 *                 type: integer
 *                 description: Minutes an explorer must stay before a visit to a place in this category counts as completed. Defaults to 30.
 *                 example: 5
 *     responses:
 *       201:
 *         description: Category created successfully
 *       403:
 *         description: Access denied - admin only
 */
router.post('/', isAuth, authorize('admin'), createCategory);

/**
 * @swagger
 * /categories/{id}:
 *   patch:
 *     summary: Update a category's name or minVisitDurationMinutes (Admin only)
 *     tags: [Categories]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Category ID
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               minVisitDurationMinutes:
 *                 type: integer
 *                 example: 5
 *     responses:
 *       200:
 *         description: Category updated successfully
 *       404:
 *         description: Category not found
 */
router.patch('/:id', isAuth, authorize('admin'), updateCategory);

/**
 * @swagger
 * /categories/{id}:
 *   delete:
 *     summary: Delete a category (Admin only)
 *     tags: [Categories]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Category ID
 *     responses:
 *       200:
 *         description: Category deleted successfully
 *       404:
 *         description: Category not found
 */
router.delete('/:id', isAuth, authorize('admin'), deleteCategory);

module.exports = router;