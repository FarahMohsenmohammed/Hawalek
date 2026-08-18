const Visit = require('../models/Visit');
const Place = require('../models/Place');


// ==========================================
// USER CHECK-IN
// ==========================================

exports.checkIn = async (req, res, next) => {
    try {
        const {
            placeId,
            latitude,
            longitude
        } = req.body;


        // Validate input
        if (
            !placeId ||
            latitude === undefined ||
            longitude === undefined
        ) {
            const error = new Error(
                'placeId, latitude and longitude are required.'
            );

            error.statusCode = 422;
            throw error;
        }


        // Find place
        const place = await Place.findOne({
            _id: placeId,
            approvalStatus: 'approved',
            subscriptionStatus: 'active',
            subscriptionExpiresAt: {
                $gt: new Date()
            }
        });


        if (!place) {
            const error = new Error(
                'Place not found or is not currently available.'
            );

            error.statusCode = 404;
            throw error;
        }


        // Check if user already visited
        const existingVisit = await Visit.findOne({
            user: req.userId,
            place: placeId
        });


        if (existingVisit) {
            const error = new Error(
                'You have already checked in to this place.'
            );

            error.statusCode = 409;
            throw error;
        }


        // Place coordinates
        const [
            placeLongitude,
            placeLatitude
        ] = place.location.coordinates;


        // Calculate distance
        const distance = calculateDistance(
            latitude,
            longitude,
            placeLatitude,
            placeLongitude
        );


        // Allowed radius = 200 meters
        const MAX_DISTANCE = 200;


        if (distance > MAX_DISTANCE) {
            const error = new Error(
                'You are too far from the place to check in.'
            );

            error.statusCode = 403;

            error.data = {
                distanceMeters: Math.round(distance),
                allowedDistanceMeters: MAX_DISTANCE
            };

            throw error;
        }


        // Create visit
        const visit = await Visit.create({
            user: req.userId,
            place: placeId,
            visitedAt: new Date(),
            verificationMethod: 'gps',
            distanceMeters: Math.round(distance)
        });


        res.status(201).json({
            message: 'Check-in successful.',
            visit
        });


    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// GET MY VISITS
// ==========================================

exports.getMyVisits = async (req, res, next) => {
    try {

        const visits = await Visit.find({
            user: req.userId
        })
            .populate('place', 'placeName address imageUrl')
            .sort({ visitedAt: -1 });


        res.status(200).json(visits);

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// DISTANCE CALCULATION
// Haversine Formula
// ==========================================

function calculateDistance(
    latitude1,
    longitude1,
    latitude2,
    longitude2
) {

    const earthRadius = 6371000;

    const lat1 = toRadians(latitude1);
    const lat2 = toRadians(latitude2);

    const deltaLat = toRadians(
        latitude2 - latitude1
    );

    const deltaLon = toRadians(
        longitude2 - longitude1
    );


    const a =
        Math.sin(deltaLat / 2) *
        Math.sin(deltaLat / 2) +
        Math.cos(lat1) *
        Math.cos(lat2) *
        Math.sin(deltaLon / 2) *
        Math.sin(deltaLon / 2);


    const c =
        2 *
        Math.atan2(
            Math.sqrt(a),
            Math.sqrt(1 - a)
        );


    return earthRadius * c;
}


function toRadians(degrees) {
    return degrees * Math.PI / 180;
}