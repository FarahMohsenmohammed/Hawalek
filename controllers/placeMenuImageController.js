const PlaceMenuImage = require('../models/PlaceMenuImage');

exports.addMenuImage = async (req, res, next) => {
    try {
        if (!req.file) {
            const error = new Error('No image uploaded');
            error.statusCode = 422;
            throw error;
        }

        const menuImage = await PlaceMenuImage.create({
            place: req.body.place,
            imageUrl: req.file.path,
        });

        res.status(201).json(menuImage);
    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};

exports.getMenuImagesByPlace = async (req, res, next) => {
    try {
        const menuImages = await PlaceMenuImage.find({ place: req.params.placeId });
        res.status(200).json(menuImages);
    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};