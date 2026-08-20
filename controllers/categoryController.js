const mongoose = require('mongoose');
const Category = require('../models/Category');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);


// ==========================================
// CREATE CATEGORY
// ==========================================

exports.createCategory = async (req, res, next) => {
    try {

        const name = (req.body.name || '').trim();

        if (!name) {
            const error = new Error('Category name is required.');
            error.statusCode = 422;
            throw error;
        }

        if (name.length > 100) {
            const error = new Error('Category name is too long.');
            error.statusCode = 422;
            throw error;
        }

        const category = await Category.create({ name });

        res.status(201).json({
            message: 'Category created successfully',
            category
        });

    } catch (err) {

        if (err.code === 11000) {
            err.statusCode = 409;
            err.message = 'Category already exists';
        }

        if (err.name === 'ValidationError') {
            err.statusCode = 422;
        }

        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// ==========================================
// GET CATEGORIES
// ==========================================

exports.getCategories = async (req, res, next) => {
    try {

        const categories = await Category.find().sort({ name: 1 });

        res.status(200).json(categories);

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// ==========================================
// DELETE CATEGORY
// ==========================================

exports.deleteCategory = async (req, res, next) => {
    try {

        if (!isValidObjectId(req.params.id)) {
            const error = new Error('Invalid category id.');
            error.statusCode = 400;
            throw error;
        }

        // NOTE: if Places/Listings reference categories by id, deleting a
        // category that is still in use will orphan those references.
        // If such a relationship exists in your schema, either block the
        // delete (check for references first) or cascade-update them here.
        // Left as-is because that relationship isn't visible in this file.

        const category = await Category.findByIdAndDelete(req.params.id);

        if (!category) {
            const error = new Error('Category not found');
            error.statusCode = 404;
            throw error;
        }

        res.status(200).json({
            message: 'Category deleted successfully'
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};