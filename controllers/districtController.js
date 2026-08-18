const District = require('../models/District');

exports.createDistrict = async (req, res, next) => {
    try {
        const { name, cityName } = req.body;
        const district = await District.create({ name, cityName });
        res.status(201).json({ message: 'District created', district });
    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};

exports.getDistricts = async (req, res, next) => {
    try {
        const districts = await District.find();
        res.status(200).json(districts);
    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};