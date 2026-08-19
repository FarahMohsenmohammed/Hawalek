const PlaceImage = require('../models/PlaceImage');
const cloudinary = require('cloudinary').v2;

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
        const images = await PlaceImage.find({
            menuImage: req.params.menuImageId
        });

        res.status(200).json(images);

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// ==========================================
// DELETE PLACE IMAGE
// ==========================================

exports.deletePlaceImage = async (req, res, next) => {
    try {
        const image = await PlaceImage.findById(req.params.id);

        if (!image) {
            const error = new Error('Place image not found');
            error.statusCode = 404;
            throw error;
        }

        // Delete from Cloudinary
        if (image.imageUrl) {
            const publicId = image.imageUrl
                .split('/upload/')[1]
                .split('/')
                .slice(1)
                .join('/')
                .replace(/\.[^/.]+$/, '');

            await cloudinary.uploader.destroy(publicId);
        }

        // Delete from MongoDB
        await PlaceImage.findByIdAndDelete(req.params.id);

        res.status(200).json({
            message: 'Place image deleted successfully'
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};