const mongoose = require('mongoose');
const {
    OFFER,
    DISCOUNT_TYPES,
    OFFER_STATUSES
} = require('../constants/offerConfig');

const offerSchema = new mongoose.Schema(
    {
        // The place the offer belongs to.
        place: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Place',
            required: true
        },

        // The business owner who created it (always the owner of the place).
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },

        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: OFFER.maxTitleLength
        },

        description: {
            type: String,
            trim: true,
            default: '',
            maxlength: OFFER.maxDescriptionLength
        },

        discountType: {
            type: String,
            enum: Object.values(DISCOUNT_TYPES),
            required: true
        },

        // 1-100 for percentage, any positive amount for fixed.
        discountValue: {
            type: Number,
            required: true,
            min: 0.01
        },

        startDate: {
            type: Date,
            required: true
        },

        endDate: {
            type: Date,
            required: true
        },

        // draft = created but not visible to explorers yet.
        status: {
            type: String,
            enum: Object.values(OFFER_STATUSES),
            default: OFFER_STATUSES.DRAFT
        },

        publishedAt: {
            type: Date,
            default: null
        },

        // How many explorers were notified when the offer was published.
        notificationsSent: {
            type: Number,
            default: 0
        }
    },
    { timestamps: true }
);

offerSchema.index({ owner: 1, createdAt: -1 });
offerSchema.index({ place: 1, status: 1, endDate: 1 });

module.exports = mongoose.model('Offer', offerSchema);
