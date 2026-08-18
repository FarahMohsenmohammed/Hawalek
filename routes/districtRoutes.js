const express = require('express');
const router = express.Router();
const { createDistrict, getDistricts } = require('../controllers/districtController');

router.get('/', getDistricts);
router.post('/', createDistrict);

module.exports = router;