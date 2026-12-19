const mongoose = require('mongoose');


const reviewSchema = new mongoose.Schema({
    place: { type: mongoose.Schema.Types.ObjectId, ref: 'Place', required: true }, // 👈 العلاقة هنا
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    rating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, default: '' },
    tags: [{ type: String }],
    helpfulCount: { type: Number, default: 0 },
    likedBy: [{
        type:
            mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }]
}, { timestamps: true });


module.exports = mongoose.model('Review', reviewSchema);