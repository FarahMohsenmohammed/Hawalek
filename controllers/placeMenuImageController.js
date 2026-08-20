const mongoose = require('mongoose');
const PlaceMenuImage = require('../models/PlaceMenuImage');
const Place = require('../models/Place');
const cloudinary = require('cloudinary').v2;

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const extractCloudinaryPublicId = (imageUrl) => {

    if (!imageUrl || !imageUrl.includes('/upload/')) {
        return null;
    }

    const afterUpload = imageUrl.split('/upload/')[1];

    if (!afterUpload) return null;

    return afterUpload
        .split('/')
        .slice(1)
        .join('/')
        .replace(/\.[^/.]+$/, '');
};

// A user may attach/remove menu images for a place only if they own that
// place, or if they're an admin. This is what was missing before - any
// authenticated user could pass an arbitrary `place` id.
const assertCanManagePlaceImages = async (placeId, req) => {

    if (!isValidObjectId(placeId)) {
        const error = new Error('Invalid place id');
        error.statusCode = 400;
        throw error;
    }

    const place = await Place.findById(placeId);

    if (!place) {
        const error = new Error('Place not found');
        error.statusCode = 404;
        throw error;
    }

    if (req.userRole !== 'admin' && place.owner.toString() !== req.userId) {
        const error = new Error('You do not have permission to manage images for this place');
        error.statusCode = 403;
        throw error;
    }

    return place;
};


// ==========================================
// ADD MENU IMAGE
// ==========================================

exports.addMenuImage = async (req, res, next) => {
    try {
        if (!req.file) {
            const error = new Error('No image uploaded');
            error.statusCode = 422;
            throw error;
        }

        await assertCanManagePlaceImages(req.body.place, req);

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


// ==========================================
// GET MENU IMAGES BY PLACE (public read)
// ==========================================

exports.getMenuImagesByPlace = async (req, res, next) => {
    try {

        if (!isValidObjectId(req.params.placeId)) {
            const error = new Error('Invalid place id');
            error.statusCode = 400;
            throw error;
        }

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

        if (!isValidObjectId(req.params.id)) {
            const error = new Error('Invalid menu image id');
            error.statusCode = 400;
            throw error;
        }

        const menuImage = await PlaceMenuImage.findById(req.params.id);

        if (!menuImage) {
            const error = new Error('Menu image not found');
            error.statusCode = 404;
            throw error;
        }

        // Ownership is checked against the place this menu image belongs
        // to, not the menu image itself.
        await assertCanManagePlaceImages(menuImage.place, req);

        const publicId = extractCloudinaryPublicId(menuImage.imageUrl);

        if (publicId) {
            try {
                await cloudinary.uploader.destroy(publicId);
            } catch (cloudErr) {
                console.log('Cloudinary cleanup failed:', cloudErr.message);
            }
        }

        await PlaceMenuImage.findByIdAndDelete(req.params.id);

        res.status(200).json({
            message: 'Menu image deleted successfully'
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};