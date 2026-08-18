const Visit = require('../models/Visit');
const Place = require('../models/Place');

const MAX_DISTANCE = 50; // meters
const REQUIRED_DURATION = 30; // minutes


// ==========================================
// USER - CHECK IN
// ==========================================

exports.checkIn = async (req, res, next) => {
    try {
        const {
            placeId,
            latitude,
            longitude
        } = req.body;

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

        // Check existing visit
        const existingVisit = await Visit.findOne({
            user: req.userId,
            place: placeId
        });

        if (existingVisit) {
            const error = new Error(
                'You have already visited this place.'
            );

            error.statusCode = 409;
            throw error;
        }

        const [
            placeLongitude,
            placeLatitude
        ] = place.location.coordinates;

        const distance = calculateDistance(
            Number(latitude),
            Number(longitude),
            placeLatitude,
            placeLongitude
        );

        // User must actually be near the place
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

        const visit = await Visit.create({
            user: req.userId,
            place: placeId,

            enteredAt: new Date(),

            verificationMethod: 'gps',

            distanceMeters: Math.round(distance),

            status: 'active'
        });

        res.status(201).json({
            message: 'Visit started successfully.',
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
// USER - UPDATE LOCATION
// ==========================================

exports.updateVisitLocation = async (req, res, next) => {
    try {
        const {
            placeId,
            latitude,
            longitude
        } = req.body;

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

        // Find active visit
        const visit = await Visit.findOne({
            user: req.userId,
            place: placeId,
            status: 'active'
        });

        if (!visit) {
            const error = new Error(
                'No active visit found.'
            );

            error.statusCode = 404;
            throw error;
        }

        // Find place
        const place = await Place.findById(placeId);

        if (!place) {
            const error = new Error(
                'Place not found.'
            );

            error.statusCode = 404;
            throw error;
        }

        const [
            placeLongitude,
            placeLatitude
        ] = place.location.coordinates;

        // Calculate current distance
        const distance = calculateDistance(
            Number(latitude),
            Number(longitude),
            placeLatitude,
            placeLongitude
        );

        // ==========================================
        // USER LEFT THE PLACE
        // ==========================================

        if (distance > MAX_DISTANCE) {

            visit.exitedAt = new Date();

            visit.durationMinutes =
                calculateDuration(
                    visit.enteredAt,
                    visit.exitedAt
                );

            visit.distanceMeters =
                Math.round(distance);

            visit.status = 'cancelled';

            await visit.save();

            return res.status(200).json({
                message:
                    'You left the place. Visit cancelled.',

                insidePlace: false,

                distanceMeters:
                    Math.round(distance),

                durationMinutes:
                    visit.durationMinutes,

                eligibleForReview: false,

                visit
            });
        }

        // ==========================================
        // USER IS STILL INSIDE
        // ==========================================

        const currentTime = new Date();

        const durationMinutes =
            calculateDuration(
                visit.enteredAt,
                currentTime
            );

        // Update latest distance
        visit.distanceMeters =
            Math.round(distance);

        await visit.save();

        // ==========================================
        // 30 MINUTES COMPLETED
        // ==========================================

        const eligibleForReview =
            durationMinutes >= REQUIRED_DURATION;

        res.status(200).json({

            message:
                'Location updated successfully.',

            insidePlace: true,

            distanceMeters:
                Math.round(distance),

            durationMinutes:
                Number(durationMinutes.toFixed(2)),

            remainingMinutes:
                Math.max(
                    0,
                    Number(
                        (
                            REQUIRED_DURATION -
                            durationMinutes
                        ).toFixed(2)
                    )
                ),

            eligibleForReview,

            visitId: visit._id

        });

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// USER - CHECK OUT
// ==========================================

exports.checkOut = async (req, res, next) => {
    try {

        const {
            placeId,
            latitude,
            longitude
        } = req.body;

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

        const visit = await Visit.findOne({
            user: req.userId,
            place: placeId,
            status: 'active'
        });

        if (!visit) {
            const error = new Error(
                'No active visit found.'
            );

            error.statusCode = 404;
            throw error;
        }

        const place = await Place.findById(placeId);

        if (!place) {
            const error = new Error(
                'Place not found.'
            );

            error.statusCode = 404;
            throw error;
        }

        const [
            placeLongitude,
            placeLatitude
        ] = place.location.coordinates;

        const distance = calculateDistance(
            Number(latitude),
            Number(longitude),
            placeLatitude,
            placeLongitude
        );

        const exitedAt = new Date();

        const durationMinutes =
            calculateDuration(
                visit.enteredAt,
                exitedAt
            );

        visit.exitedAt = exitedAt;

        visit.durationMinutes =
            Number(durationMinutes.toFixed(2));

        visit.distanceMeters =
            Math.round(distance);

        visit.status = 'completed';

        await visit.save();

        const eligibleForReview =
            durationMinutes >= REQUIRED_DURATION &&
            distance <= MAX_DISTANCE;

        res.status(200).json({

            message:
                'Visit completed successfully.',

            visit,

            durationMinutes:
                visit.durationMinutes,

            eligibleForReview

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
            .populate(
                'place',
                'placeName address'
            )
            .sort({
                enteredAt: -1
            });

        res.status(200).json(visits);

    } catch (err) {

        if (!err.statusCode) {
            err.statusCode = 500;
        }

        next(err);
    }
};


// ==========================================
// HELPER - CALCULATE DURATION
// ==========================================

function calculateDuration(
    startDate,
    endDate
) {
    const milliseconds =
        endDate.getTime() -
        startDate.getTime();

    return milliseconds /
        (1000 * 60);
}


// ==========================================
// HELPER - HAVERSINE DISTANCE
// ==========================================

function calculateDistance(
    latitude1,
    longitude1,
    latitude2,
    longitude2
) {

    const earthRadius = 6371000;

    const lat1 =
        toRadians(latitude1);

    const lat2 =
        toRadians(latitude2);

    const deltaLat =
        toRadians(
            latitude2 - latitude1
        );

    const deltaLon =
        toRadians(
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
    return degrees *
        Math.PI /
        180;
}