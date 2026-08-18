const admin = require('firebase-admin');
const path = require('path');

const serviceAccount = require(
    path.join(__dirname, 'hawalek-e55d0-firebase-adminsdk-fbsvc-6d4f4ef81d.json')
);

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

console.log('Firebase Admin initialized successfully');

module.exports = admin;