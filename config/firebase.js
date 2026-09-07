const { initializeApp, cert } = require('firebase-admin/app');
const path = require('path');

const serviceAccount = require(
    path.join(__dirname, 'hawalek-e55d0-firebase-adminsdk-fbsvc-6d4f4ef81d.json')
);

initializeApp({
    credential: cert(serviceAccount)
});

console.log('Firebase Admin initialized successfully');

const admin = require('firebase-admin');
module.exports = admin;