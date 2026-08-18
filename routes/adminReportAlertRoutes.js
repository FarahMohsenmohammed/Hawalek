const isAuth = require('../middleware/isAuth');

const express = require('express');
const router = express.Router();
const {
    createAlert, getAllAlerts, assignToMe, resolveAlert
} = require('../controllers/adminReportAlertController');

router.post('/', createAlert);
router.get('/', getAllAlerts);
router.patch('/:id/assign', isAuth, assignToMe);
router.patch('/:id/resolve', isAuth, resolveAlert);

module.exports = router;