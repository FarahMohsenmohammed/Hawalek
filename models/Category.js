const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
    name: { type: String, required: true, unique: true, trim: true },
    minVisitDurationMinutes: {
        type: Number,
        default: 30,
        min: [5, 'minVisitDurationMinutes must be at least 5 minutes']
    },
}, { timestamps: true });

module.exports = mongoose.model('Category', categorySchema);