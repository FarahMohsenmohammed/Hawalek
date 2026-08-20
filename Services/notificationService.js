const admin = require('../config/firebase');


// ==========================================
// SEND PUSH NOTIFICATION
// ==========================================

const sendPushNotification = async ({
    fcmToken,
    title,
    body,
    data = {}
}) => {

    if (!fcmToken) {
        console.log('No FCM token found. Push notification skipped.');
        return;
    }

    try {

        const message = {
            token: fcmToken,

            notification: {
                title,
                body
            },

            data: Object.fromEntries(
                Object.entries(data).map(([key, value]) => [
                    key,
                    String(value)
                ])
            )
        };

        const response = await admin.messaging().send(message);

        console.log(
            'Push notification sent successfully:',
            response
        );

        return response;

    } catch (error) {

        console.log(
            'Failed to send push notification:',
            error.message
        );
    }
};


module.exports = {
    sendPushNotification
};