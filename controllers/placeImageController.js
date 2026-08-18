const PlaceImage = require('../models/PlaceImage');

exports.addPlaceImage = async (req, res, next) => {
    try {
        if (!req.file) {
            const error = new Error('No image uploaded');
            error.statusCode = 422;
            throw error;
        }
        const image = await PlaceImage.create({
            menuImage: req.body.menuImage,
            imageUrl: req.file.path,
        });
        res.status(201).json(image);
    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};

exports.getImagesByMenuImage = async (req, res, next) => {
    try {
        const images = await PlaceImage.find({ menuImage: req.params.menuImageId });
        res.status(200).json(images);
    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};