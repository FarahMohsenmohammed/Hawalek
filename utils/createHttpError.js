// Creates an Error that the global error handler in app.js turns into an
// HTTP response with the given status code.
const createHttpError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

module.exports = createHttpError;