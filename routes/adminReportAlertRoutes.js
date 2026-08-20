const isAuth = require('../middleware/isAuth');
const authorize = require('../middleware/authorize');

const express = require('express');
const router = express.Router();
const {
    createAlert, getAllAlerts, assignToMe, resolveAlert
} = require('../controllers/adminReportAlertController');


router.post('/', isAuth, createAlert);
router.get('/', isAuth, authorize('admin'), getAllAlerts);
router.patch('/:id/assign', isAuth, authorize('admin'), assignToMe);
router.patch('/:id/resolve', isAuth, authorize('admin'), resolveAlert);

module.exports = router;