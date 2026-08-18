const mongoose = require('mongoose');

const placeMenuImageSchema = new mongoose.Schema({
    place: { type: mongoose.Schema.Types.ObjectId, ref: 'Place', required: true },
    imageUrl: { type: String, required: true },
}, { timestamps: true });

module.exports = mongoose.model('PlaceMenuImage', placeMenuImageSchema);