

const authorize = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.userRole)) {
            const error = new Error('Access denied');
            error.statusCode = 403;
            return next(error);
        }

        next();
    };
};

module.exports = authorize;