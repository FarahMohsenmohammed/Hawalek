// Safe to run more than once: existing features are left untouched.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const Feature = require('../models/Feature');

const FEATURES = [
    'Kids Area',
    'Outdoor Seating',
    'Wi-Fi',
    'Parking',
    'Wheelchair Accessible',
    'Family Friendly',
    'Delivery',
    'Cashless Payment'
];

(async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        await Feature.init();

        let added = 0;
        for (const name of FEATURES) {
            const result = await Feature.updateOne(
                { name },
                { $setOnInsert: { name } },
                { upsert: true, collation: { locale: 'en', strength: 2 } }
            );
            added += result.upsertedCount;
        }

        console.log(`Features added: ${added}, already existing: ${FEATURES.length - added}`);
    } catch (err) {
        console.error(err);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
})();
