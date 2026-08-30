const swaggerJsdoc = require('swagger-jsdoc');

const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: '7awalek API',
            version: '1.0.0',
            description: 'API documentation for 7awalek backend ',
        },
        servers: [
            { url: 'http://localhost:5000', description: 'Local server' }
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                },
            },
        },
    },
    apis: ['./routes/*.js'],   // بيدور على التعليقات الموثّقة في كل ملفات routes
};

module.exports = swaggerJsdoc(options);