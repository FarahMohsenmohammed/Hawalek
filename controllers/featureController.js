const mongoose = require('mongoose');
const Feature = require('../models/Feature');
const Place = require('../models/Place');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);



//* CREATE FEATURE

exports.createFeature = async (req, res, next) => {
    try {

        const name = (req.body.name || '').trim();

        if (!name) {
            const error = new Error('Feature name is required.');
            error.statusCode = 422;
            throw error;
        }

        if (name.length > 100) {
            const error = new Error('Feature name is too long.');
            error.statusCode = 422;
            throw error;
        }

        const feature = await Feature.create({ name });

        res.status(201).json({
            message: 'Feature created successfully',
            feature
        });

    } catch (err) {

        if (err.code === 11000) {
            err.statusCode = 409;
            err.message = 'Feature already exists';
        }

        if (err.name === 'ValidationError') {
            err.statusCode = 422;
        }

        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// * GET FEATURES
// Public: used by the explorer filter screen and the owner place form.

exports.getFeatures = async (req, res, next) => {
    try {

        const features = await Feature.find().sort({ name: 1 });

        res.status(200).json(features);

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


//? UPDATE FEATURE

exports.updateFeature = async (req, res, next) => {
    try {

        if (!isValidObjectId(req.params.id)) {
            const error = new Error('Invalid feature id.');
            error.statusCode = 400;
            throw error;
        }

        const feature = await Feature.findById(req.params.id);

        if (!feature) {
            const error = new Error('Feature not found');
            error.statusCode = 404;
            throw error;
        }

        if (req.body.name !== undefined) {

            const name = (req.body.name || '').trim();

            if (!name) {
                const error = new Error('Feature name cannot be empty.');
                error.statusCode = 422;
                throw error;
            }

            if (name.length > 100) {
                const error = new Error('Feature name is too long.');
                error.statusCode = 422;
                throw error;
            }

            feature.name = name;
        }

        await feature.save();

        res.status(200).json({
            message: 'Feature updated successfully',
            feature
        });

    } catch (err) {

        if (err.code === 11000) {
            err.statusCode = 409;
            err.message = 'Feature already exists';
        }

        if (err.name === 'ValidationError') {
            err.statusCode = 422;
        }

        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


//! DELETE FEATURE
// Blocked while any place still uses the feature, so places are never
// left pointing at a feature that no longer exists.

exports.deleteFeature = async (req, res, next) => {
    try {

        if (!isValidObjectId(req.params.id)) {
            const error = new Error('Invalid feature id.');
            error.statusCode = 400;
            throw error;
        }

        const feature = await Feature.findById(req.params.id);

        if (!feature) {
            const error = new Error('Feature not found');
            error.statusCode = 404;
            throw error;
        }

        const inUse = await Place.exists({ features: feature._id });

        if (inUse) {
            const error = new Error(
                'Feature is assigned to places and cannot be deleted'
            );
            error.statusCode = 409;
            throw error;
        }

        await feature.deleteOne();

        res.status(200).json({
            message: 'Feature deleted successfully'
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};