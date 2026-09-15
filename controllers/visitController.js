const Visit = require('../models/Visit');
const Place = require('../models/Place');

const MAX_DISTANCE = 30; // meters

// Used only if a place's category is missing or has no
// minVisitDurationMinutes set. Normally the required duration comes from
// Category.minVisitDurationMinutes (e.g. a pharmacy needs far less time
// than a restaurant) and is snapshotted onto the Visit at check-in.
const DEFAULT_REQUIRED_DURATION = 30; // minutes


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


        // ==========================================
        // VALIDATE INPUT
        // ==========================================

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


        // ==========================================
        // VALIDATE GPS VALUES
        // ==========================================

        const userLatitude = Number(latitude);
        const userLongitude = Number(longitude);

        if (
            !Number.isFinite(userLatitude) ||
            !Number.isFinite(userLongitude) ||
            userLatitude < -90 ||
            userLatitude > 90 ||
            userLongitude < -180 ||
            userLongitude > 180
        ) {
            const error = new Error(
                'Invalid latitude or longitude.'
            );

            error.statusCode = 422;
            throw error;
        }


        // ==========================================
        // FIND AVAILABLE PLACE
        // ==========================================

        const place = await Place.findOne({
            _id: placeId,
            approvalStatus: 'approved',
            subscriptionStatus: 'active',
            subscriptionExpiresAt: {
                $gt: new Date()
            }
        }).populate('category', 'minVisitDurationMinutes');

        if (!place) {
            const error = new Error(
                'Place not found or is not currently available.'
            );

            error.statusCode = 404;
            throw error;
        }


        // ==========================================
        // REQUIRED DURATION FOR THIS PLACE'S CATEGORY
        // ==========================================
        // e.g. a pharmacy's category can be configured with a much
        // shorter minVisitDurationMinutes than a restaurant's.

        const requiredDurationMinutes =
            (place.category && Number.isFinite(place.category.minVisitDurationMinutes))
                ? place.category.minVisitDurationMinutes
                : DEFAULT_REQUIRED_DURATION;


        // ==========================================
        // USER CAN HAVE ONLY ONE ACTIVE VISIT
        // ==========================================

        const activeVisit = await Visit.findOne({
            user: req.userId,
            status: 'active'
        });

        if (activeVisit) {
            const error = new Error(
                'You already have an active visit.'
            );

            error.statusCode = 409;
            throw error;
        }


        // ==========================================
        // USER CAN VISIT SAME PLACE MORE THAN ONCE
        // ==========================================

        const existingVisit = await Visit.findOne({
            user: req.userId,
            place: placeId,
            status: { $ne: 'cancelled' }
        });

        if (existingVisit) {
            const error = new Error(
                'You have already visited this place.'
            );

            error.statusCode = 409;
            throw error;
        }


        // ==========================================
        // GET PLACE COORDINATES
        // ==========================================

        const [
            placeLongitude,
            placeLatitude
        ] = place.location.coordinates;


        // ==========================================
        // CALCULATE DISTANCE
        // ==========================================

        const distance = calculateDistance(
            userLatitude,
            userLongitude,
            placeLatitude,
            placeLongitude
        );


        // ==========================================
        // USER MUST BE WITHIN 30 METERS
        // ==========================================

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


        // ==========================================
        // START VISIT
        // ==========================================

        const visit = await Visit.create({

            user: req.userId,

            place: placeId,

            enteredAt: new Date(),

            verificationMethod: 'gps',

            distanceMeters:
                Math.round(distance),

            requiredDurationMinutes,

            status: 'active'
        });


        res.status(201).json({

            message:
                'Visit started successfully.',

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


        // ==========================================
        // VALIDATE INPUT
        // ==========================================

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


        // ==========================================
        // VALIDATE GPS
        // ==========================================

        const userLatitude = Number(latitude);
        const userLongitude = Number(longitude);

        if (
            !Number.isFinite(userLatitude) ||
            !Number.isFinite(userLongitude) ||
            userLatitude < -90 ||
            userLatitude > 90 ||
            userLongitude < -180 ||
            userLongitude > 180
        ) {
            const error = new Error(
                'Invalid latitude or longitude.'
            );

            error.statusCode = 422;
            throw error;
        }


        // ==========================================
        // FIND ACTIVE VISIT
        // ==========================================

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


        // ==========================================
        // FIND PLACE
        // ==========================================

        const place = await Place.findById(placeId);

        if (!place) {
            const error = new Error(
                'Place not found.'
            );

            error.statusCode = 404;
            throw error;
        }


        // ==========================================
        // PLACE COORDINATES
        // ==========================================

        const [
            placeLongitude,
            placeLatitude
        ] = place.location.coordinates;


        // ==========================================
        // CALCULATE CURRENT DISTANCE
        // ==========================================

        const distance = calculateDistance(
            userLatitude,
            userLongitude,
            placeLatitude,
            placeLongitude
        );


        const currentTime = new Date();

        const durationMinutes =
            calculateDuration(
                visit.enteredAt,
                currentTime
            );


        // ==========================================
        // USER LEFT THE 30-METER RADIUS
        // ==========================================

        if (distance > MAX_DISTANCE) {

            visit.exitedAt = currentTime;

            visit.durationMinutes =
                Number(
                    durationMinutes.toFixed(2)
                );

            visit.distanceMeters =
                Math.round(distance);

            // Leaving the allowed radius ends
            // the verification successfully.
            // If the user leaves before completing
            // the required duration, the visit is cancelled.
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

        visit.distanceMeters =
            Math.round(distance);

        await visit.save();


        // ==========================================
        // CHECK REQUIRED DURATION (per category)
        // ==========================================

        const requiredDurationMinutes =
            visit.requiredDurationMinutes || DEFAULT_REQUIRED_DURATION;

        const eligibleForReview =
            durationMinutes >= requiredDurationMinutes;


        res.status(200).json({

            message:
                'Location updated successfully.',

            insidePlace: true,

            distanceMeters:
                Math.round(distance),

            durationMinutes:
                Number(
                    durationMinutes.toFixed(2)
                ),

            requiredDurationMinutes,

            remainingMinutes:
                Math.max(
                    0,
                    Number(
                        (
                            requiredDurationMinutes -
                            durationMinutes
                        ).toFixed(2)
                    )
                ),

            eligibleForReview,

            visitId:
                visit._id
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


        // ==========================================
        // VALIDATE INPUT
        // ==========================================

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


        // ==========================================
        // VALIDATE GPS
        // ==========================================

        const userLatitude = Number(latitude);
        const userLongitude = Number(longitude);

        if (
            !Number.isFinite(userLatitude) ||
            !Number.isFinite(userLongitude) ||
            userLatitude < -90 ||
            userLatitude > 90 ||
            userLongitude < -180 ||
            userLongitude > 180
        ) {
            const error = new Error(
                'Invalid latitude or longitude.'
            );

            error.statusCode = 422;
            throw error;
        }


        // ==========================================
        // FIND ACTIVE VISIT
        // ==========================================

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


        // ==========================================
        // FIND PLACE
        // ==========================================

        const place = await Place.findById(placeId);

        if (!place) {
            const error = new Error(
                'Place not found.'
            );

            error.statusCode = 404;
            throw error;
        }


        // ==========================================
        // PLACE COORDINATES
        // ==========================================

        const [
            placeLongitude,
            placeLatitude
        ] = place.location.coordinates;


        // ==========================================
        // FINAL DISTANCE
        // ==========================================

        const distance = calculateDistance(
            userLatitude,
            userLongitude,
            placeLatitude,
            placeLongitude
        );


        const exitedAt = new Date();


        // ==========================================
        // FINAL DURATION
        // ==========================================

        const durationMinutes =
            calculateDuration(
                visit.enteredAt,
                exitedAt
            );


        visit.exitedAt = exitedAt;

        visit.durationMinutes =
            Number(
                durationMinutes.toFixed(2)
            );

        visit.distanceMeters =
            Math.round(distance);


        // ==========================================
        // CHECK VISIT ELIGIBILITY (required duration is
        // per-category, snapshotted on the visit at check-in)
        // ==========================================

        const requiredDurationMinutes =
            visit.requiredDurationMinutes || DEFAULT_REQUIRED_DURATION;

        const completedSuccessfully =
            durationMinutes >= requiredDurationMinutes &&
            distance <= MAX_DISTANCE;


        // ==========================================
        // COMPLETED VISIT
        // ==========================================

        if (completedSuccessfully) {

            visit.status = 'completed';

            await visit.save();


            return res.status(200).json({

                message:
                    'Visit completed successfully.',

                visit,

                durationMinutes:
                    visit.durationMinutes,

                eligibleForReview: true
            });
        }


        // ==========================================
        // UNSUCCESSFUL VISIT
        // ==========================================

        visit.status = 'cancelled';

        await visit.save();


        return res.status(200).json({

            message:
                durationMinutes < requiredDurationMinutes
                    ? `Visit cancelled because you did not stay for ${requiredDurationMinutes} minute(s).`
                    : 'Visit cancelled because you are outside the allowed distance.',

            visit,

            durationMinutes:
                visit.durationMinutes,

            requiredDurationMinutes,

            distanceMeters:
                visit.distanceMeters,

            eligibleForReview: false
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