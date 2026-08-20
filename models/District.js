const mongoose = require('mongoose');

const districtSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    cityName: {
        type: String,
        required: true,
        trim: true
    },
}, { timestamps: true });

// Without this, the same district name could be created under the same
// city an unlimited number of times - there was nothing in the schema
// actually enforcing uniqueness (the controller's duplicate-key handling
// had nothing to trigger it).
districtSchema.index({ name: 1, cityName: 1 }, { unique: true });

module.exports = mongoose.model('District', districtSchema);