const SavedPlace = require('../models/SavedPlace');
const Place = require('../models/Place');

// ==========================================
// SAVE PLACE
// ==========================================

exports.savePlace = async (req, res, next) => {
    try {
        const { placeId } = req.params;

        // Make sure place exists
        const place = await Place.findById(placeId);

        if (!place) {
            const error = new Error('Place not found');
            error.statusCode = 404;
            throw error;
        }

        // Check if already saved
        const existingSavedPlace = await SavedPlace.findOne({
            user: req.userId,
            place: placeId
        });

        if (existingSavedPlace) {
            const error = new Error('Place already saved');
            error.statusCode = 409;
            throw error;
        }

        const savedPlace = await SavedPlace.create({
            user: req.userId,
            place: placeId
        });

        res.status(201).json({
            message: 'Place saved successfully',
            savedPlace
        });

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// GET MY SAVED PLACES
// ==========================================

exports.getMySavedPlaces = async (req, res, next) => {
    try {
        const savedPlaces = await SavedPlace.find({
            user: req.userId
        })
            .populate({
                path: 'place',
                populate: [
                    {
                        path: 'category',
                        select: 'name'
                    },
                    {
                        path: 'district',
                        select: 'name cityName'
                    },
                    {
                        path: 'owner',
                        select: 'fullName'
                    }
                ]
            })
            .sort({ createdAt: -1 });

        res.status(200).json(savedPlaces);

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// REMOVE SAVED PLACE
// ==========================================

exports.removeSavedPlace = async (req, res, next) => {
    try {
        const { placeId } = req.params;

        const savedPlace = await SavedPlace.findOneAndDelete({
            user: req.userId,
            place: placeId
        });

        if (!savedPlace) {
            const error = new Error('Saved place not found');
            error.statusCode = 404;
            throw error;
        }

        res.status(200).json({
            message: 'Place removed from saved places'
        });

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};