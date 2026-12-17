const mongoose = require('mongoose');
const featureSchema = new mongoose.Schema({
    name: 
    { 
        type: String, 
        required: true, 
        trim: true, 
        maxlength: 100 },
}, { timestamps: true });

featureSchema.index(
    { name: 1 },
    { unique: true, collation: { locale: 'en', strength: 2 } }
);

module.exports = mongoose.model('Feature', featureSchema);