const mongoose = require('mongoose');

const adminReportAlertSchema = new mongoose.Schema({
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    assignedAdmin: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

    alertType: {
        type: String,
        enum: ['place_pending', 'user_flagged', 'review_flagged'],
        required: true
    },

    targetType: {
        type: String,
        enum: ['place', 'user', 'review'],   // متطابق مع alertType
        required: true
    },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },

    title: { type: String, required: true },
    description: { type: String },
    reason: { type: String },   // مهم خصوصًا في user_flagged (ليه اتبلغ عنه)

    status: {
        type: String,
        enum: ['pending', 'reviewed', 'dismissed'],
        default: 'pending'
    },
}, { timestamps: true });

module.exports = mongoose.model('AdminReportAlert', adminReportAlertSchema);