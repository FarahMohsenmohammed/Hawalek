const mongoose = require('mongoose');
const PlaceImage = require('../models/PlaceImage');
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

// A PlaceImage hangs off a PlaceMenuImage, which hangs off a Place.
// Permission to manage it is decided by who owns that Place - so this
// walks the chain and checks ownership at the end, same rule as the
// menu-image controller.
const assertCanManageMenuImageChildren = async (menuImageId, req) => {

    if (!isValidObjectId(menuImageId)) {
        const error = new Error('Invalid menu image id');
        error.statusCode = 400;
        throw error;
    }

    const menuImage = await PlaceMenuImage.findById(menuImageId);

    if (!menuImage) {
        const error = new Error('Menu image not found');
        error.statusCode = 404;
        throw error;
    }

    const place = await Place.findById(menuImage.place);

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

    return { menuImage, place };
};


// ==========================================
// ADD PLACE IMAGE
// ==========================================

exports.addPlaceImage = async (req, res, next) => {
    try {
        if (!req.file) {
            const error = new Error('No image uploaded');
            error.statusCode = 422;
            throw error;
        }

        await assertCanManageMenuImageChildren(req.body.menuImage, req);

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


// ==========================================
// GET IMAGES BY MENU IMAGE (public read)
// ==========================================

exports.getImagesByMenuImage = async (req, res, next) => {
    try {

        if (!isValidObjectId(req.params.menuImageId)) {
            const error = new Error('Invalid menu image id');
            error.statusCode = 400;
            throw error;
        }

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

        if (!isValidObjectId(req.params.id)) {
            const error = new Error('Invalid place image id');
            error.statusCode = 400;
            throw error;
        }

        const image = await PlaceImage.findById(req.params.id);

        if (!image) {
            const error = new Error('Place image not found');
            error.statusCode = 404;
            throw error;
        }

        await assertCanManageMenuImageChildren(image.menuImage, req);

        const publicId = extractCloudinaryPublicId(image.imageUrl);

        if (publicId) {
            try {
                await cloudinary.uploader.destroy(publicId);
            } catch (cloudErr) {
                console.log('Cloudinary cleanup failed:', cloudErr.message);
            }
        }

        await PlaceImage.findByIdAndDelete(req.params.id);

        res.status(200).json({
            message: 'Place image deleted successfully'
        });

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};