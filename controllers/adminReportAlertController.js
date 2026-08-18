const AdminReportAlert = require('../models/AdminReportAlert');
const Place = require('../models/Place');
const User = require('../models/User');

exports.createAlert = async (req, res, next) => {
    try {
        const { alertType, targetType, targetId, title, description, reason } = req.body;
        const alert = await AdminReportAlert.create({
            reporter: req.userId || null,
            alertType,
            targetType,
            targetId,
            title,
            description,
            reason,
        });
        res.status(201).json(alert);
    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};

exports.getAllAlerts = async (req, res, next) => {
    try {
        const alerts = await AdminReportAlert.find()
            .populate('reporter', 'fullName email')
            .populate('assignedAdmin', 'fullName email')
            .sort({ createdAt: -1 });
        res.status(200).json(alerts);
    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};

// الأدمن بياخد التقرير لنفسه عشان يراجعه
exports.assignToMe = async (req, res, next) => {
    try {
        const alert = await AdminReportAlert.findByIdAndUpdate(
            req.params.id,
            { assignedAdmin: req.userId },
            { new: true }
        );
        res.status(200).json(alert);
    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};

// الأدمن بياخد قرار (approve/reject لمكان، أو suspend ليوزر)
exports.resolveAlert = async (req, res, next) => {
    try {
        const alert = await AdminReportAlert.findById(req.params.id);
        if (!alert) {
            const error = new Error('Alert not found');
            error.statusCode = 404;
            throw error;
        }

        const { action } = req.body; // 'approve' | 'reject' | 'suspend' | 'dismiss'

        if (alert.targetType === 'place') {
            const newStatus = action === 'approve' ? 'approved' : 'rejected';
            await Place.findByIdAndUpdate(alert.targetId, { approvalStatus: newStatus });
        }

        if (alert.targetType === 'user') {
            const newStatus = action === 'suspend' ? 'suspended' : 'active';
            await User.findByIdAndUpdate(alert.targetId, { status: newStatus });
        }

        alert.status = action === 'dismiss' ? 'dismissed' : 'reviewed';
        await alert.save();

        res.status(200).json({ message: 'Alert resolved', alert });
    } catch (err) {
        if (!err.statusCode) err.statusCode = 500;
        next(err);
    }
};