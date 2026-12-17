const FavoritePlace = require('../models/FavoritePlace');
const Place = require('../models/Place');

// ==========================================
// ADD PLACE TO FAVORITES
// ==========================================

exports.addFavorite = async (req, res, next) => {
    try {
        const { placeId } = req.params;

        // Make sure place exists
        const place = await Place.findById(placeId);

        if (!place) {
            const error = new Error('Place not found');
            error.statusCode = 404;
            throw error;
        }

        // Check if already in favorites
        const existingFavorite = await FavoritePlace.findOne({
            user: req.userId,
            place: placeId
        });

        if (existingFavorite) {
            const error = new Error('Place already in favorites');
            error.statusCode = 409;
            throw error;
        }

        const favoritePlace = await FavoritePlace.create({
            user: req.userId,
            place: placeId
        });

        res.status(201).json({
            message: 'Place added to favorites successfully',
            favoritePlace
        });

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// GET MY FAVORITES
// ==========================================

exports.getMyFavorites = async (req, res, next) => {
    try {
        const favoritePlaces = await FavoritePlace.find({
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

        res.status(200).json(favoritePlaces);

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// REMOVE FROM FAVORITES
// ==========================================

exports.removeFavorite = async (req, res, next) => {
    try {
        const { placeId } = req.params;

        const favoritePlace = await FavoritePlace.findOneAndDelete({
            user: req.userId,
            place: placeId
        });

        if (!favoritePlace) {
            const error = new Error('Favorite place not found');
            error.statusCode = 404;
            throw error;
        }

        res.status(200).json({
            message: 'Place removed from favorites successfully'
        });

    } catch (err) {
        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};