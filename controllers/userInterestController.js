const UserInterest = require('../models/UserInterest');
const Category = require('../models/Category');


// Add interest
exports.addInterest = async (req, res, next) => {
    try {
        const { category } = req.body;

        // Check category exists
        const existingCategory = await Category.findById(category);

        if (!existingCategory) {
            const error = new Error('Category not found');
            error.statusCode = 404;
            throw error;
        }

        // Check if already added
        const alreadyExists = await UserInterest.findOne({
            user: req.userId,
            category
        });

        if (alreadyExists) {
            const error = new Error('Category already added to interests');
            error.statusCode = 409;
            throw error;
        }

        const interest = await UserInterest.create({
            user: req.userId,
            category
        });

        res.status(201).json({
            message: 'Interest added successfully',
            interest
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// Get my interests
exports.getMyInterests = async (req, res, next) => {
    try {
        const interests = await UserInterest
            .find({ user: req.userId })
            .populate('category', 'name');

        res.status(200).json(interests);

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// Remove interest
exports.removeInterest = async (req, res, next) => {
    try {
        const interest = await UserInterest.findOneAndDelete({
            user: req.userId,
            category: req.params.categoryId
        });

        if (!interest) {
            const error = new Error('Interest not found');
            error.statusCode = 404;
            throw error;
        }

        res.status(200).json({
            message: 'Interest removed successfully'
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};