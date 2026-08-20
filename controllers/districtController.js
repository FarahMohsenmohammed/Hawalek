const District = require('../models/District');


// ==========================================
// CREATE DISTRICT
// ==========================================

exports.createDistrict = async (req, res, next) => {
    try {

        const name = (req.body.name || '').trim();
        const cityName = (req.body.cityName || '').trim();

        if (!name || !cityName) {
            const error = new Error('District name and city name are required.');
            error.statusCode = 422;
            throw error;
        }

        if (name.length > 100 || cityName.length > 100) {
            const error = new Error('Name is too long.');
            error.statusCode = 422;
            throw error;
        }

        // If you have a separate City model, uncomment and adapt this to
        // make sure districts can't be created against a nonexistent city:
        //
        // const cityExists = await City.exists({ name: cityName });
        // if (!cityExists) {
        //     const error = new Error('City not found.');
        //     error.statusCode = 404;
        //     throw error;
        // }

        const district = await District.create({ name, cityName });

        res.status(201).json({ message: 'District created', district });

    } catch (err) {

        if (err.code === 11000) {
            err.statusCode = 409;
            err.message = 'District already exists in this city';
        }

        if (err.name === 'ValidationError') {
            err.statusCode = 422;
        }

        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};


// ==========================================
// GET DISTRICTS
// ==========================================

exports.getDistricts = async (req, res, next) => {
    try {

        // Optional filtering by city, since callers will usually want the
        // districts for one city rather than the entire table.
        const filter = {};

        if (req.query.cityName) {
            filter.cityName = req.query.cityName.trim();
        }

        const districts = await District.find(filter).sort({ name: 1 });

        res.status(200).json(districts);

    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};