const Category = require('../models/Category');

exports.createCategory = async (req, res, next) => {
    try {
        const { name } = req.body;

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

        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};

exports.getCategories = async (req, res, next) => {
    try {
        const categories = await Category.find().sort({ name: 1 });

        res.status(200).json(categories);
    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};

exports.deleteCategory = async (req, res, next) => {
    try {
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