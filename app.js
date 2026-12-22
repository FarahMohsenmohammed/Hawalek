require('dotenv').config();
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
require('dotenv').config();
require('./config/firebase');
const app = express();
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./config/swagger');
const {
    startSubscriptionJob
} = require('./jobs/subscriptionJob');
const {
    startSentimentRetryJob
} = require('./jobs/sentimentRetryJob');

// CORS — يسمح للـ frontend يكلم الـ API
app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader(
        'Access-Control-Allow-Methods',
        'OPTIONS, GET, POST, PUT, PATCH, DELETE'
    );
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    next();
});

app.use(express.json());

app.get('/', (req, res) => {
    res.json({ message: '7awalek API is running' });
});

// 👇 الـ Routes بتتحط هنا — بعد الـ middlewares العامة، وقبل الـ error handler
app.use('/auth', require('./routes/auth'));
app.use('/categories', require('./routes/categoryRoutes'));
app.use('/districts', require('./routes/districtRoutes'));
app.use('/places', require('./routes/placeRoutes'));
app.use('/notifications', require('./routes/notificationRoutes'));
app.use('/menu-images', require('./routes/placeMenuImageRoutes'));
app.use('/place-images', require('./routes/placeImageRoutes'));
app.use('/reviews', require('./routes/reviewRoutes'));
app.use('/favorite-places', require('./routes/favoritePlaceRoutes'));
app.use('/user-interests', require('./routes/userInterestRoutes'));
app.use('/admin-alerts', require('./routes/adminReportAlertRoutes'));
app.use('/users', require('./routes/userRoutes'));
app.use('/owner-analytics', require('./routes/ownerAnalyticsRoutes'));
app.use('/recent-searches', require('./routes/recentSearchRoutes'));
app.use('/subscription-plans', require('./routes/subscriptionPlanRoutes'));
app.use('/offers', require('./routes/offerRoutes'));
app.use('/place-interactions', require('./routes/placeInteractionRoutes'));
app.use('/subscription-plans', require('./routes/subscriptionPlanRoutes'));
app.use('/features', require('./routes/featureRoutes'))
app.use('/7awalek', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/api-docs-json', (req, res) => {
    res.setHeader('Content-Disposition', 'attachment; filename="hawalek-swagger.json"');
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
});

// Error handling middleware — لازم يكون آخر حاجة قبل الاتصال بالداتا بيز
app.use((error, req, res, next) => {
    console.log(error);
    const status = error.statusCode || 500;
    const message = error.message;
    const data = error.data;
    res.status(status).json({ message: message, data: data });
});

mongoose
    .connect(process.env.MONGO_URI)
    .then(() => {
        startSubscriptionJob();
        startSentimentRetryJob();
        app.listen(process.env.PORT || 5000, () => {
            console.log(`Server running on port ${process.env.PORT || 5000}`);
            console.log('MongoDB Connected');
        });
    })
    .catch((err) => console.log(err));
