module.exports = (req, res, next) => {
    if (req.userRole !== 'admin') {
        const error = new Error('Access denied. Admin only.');
        error.statusCode = 403;
        return next(error);
    }

    next();
};