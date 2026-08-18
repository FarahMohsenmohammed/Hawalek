const mongoose = require('mongoose');

const placeImageSchema = new mongoose.Schema({
    menuImage: { type: mongoose.Schema.Types.ObjectId, ref: 'PlaceMenuImage', required: true },
    imageUrl: { type: String, required: true },
}, { timestamps: true });

module.exports = mongoose.model('PlaceImage', placeImageSchema);