const PlaceMenuImage = require('../models/PlaceMenuImage');
const cloudinary = require('cloudinary').v2;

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
        const menuImages = await PlaceMenuImage.find({
            place: req.params.placeId
        });

        res.status(200).json(menuImages);

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// ==========================================
// DELETE MENU IMAGE
// ==========================================

exports.deleteMenuImage = async (req, res, next) => {
    try {
        const menuImage = await PlaceMenuImage.findById(req.params.id);

        if (!menuImage) {
            const error = new Error('Menu image not found');
            error.statusCode = 404;
            throw error;
        }

        // Delete from Cloudinary
        if (menuImage.imageUrl) {
            const publicId = menuImage.imageUrl
                .split('/upload/')[1]
                .split('/')
                .slice(1)
                .join('/')
                .replace(/\.[^/.]+$/, '');

            await cloudinary.uploader.destroy(publicId);
        }

        // Delete from MongoDB
        await PlaceMenuImage.findByIdAndDelete(req.params.id);

        res.status(200).json({
            message: 'Menu image deleted successfully'
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};