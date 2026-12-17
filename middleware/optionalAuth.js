const jwt = require('jsonwebtoken');
const User = require('../models/User');

module.exports = async (req, res, next) => {
    const authHeader = req.get('Authorization');

    // Allow public access when no token is provided.
    if (!authHeader) {
        return next();
    }

    const match = authHeader.match(/^Bearer\s+(\S+)$/i);

    if (!match) {
        const error = new Error('Not authenticated.');
        error.statusCode = 401;
        return next(error);
    }

    try {
        const decodedToken = jwt.verify(match[1], process.env.JWT_SECRET);

        if (!decodedToken || !decodedToken.userId) {
            const error = new Error('Not authenticated.');
            error.statusCode = 401;
            return next(error);
        }

        const user = await User.findById(decodedToken.userId)
            .select('tokenVersion role status');

        if (!user) {
            const error = new Error('Not authenticated.');
            error.statusCode = 401;
            return next(error);
        }

        if ((decodedToken.tokenVersion || 0) !== (user.tokenVersion || 0)) {
            const error = new Error('Session expired. Please log in again.');
            error.statusCode = 401;
            return next(error);
        }

        if (user.status !== 'active') {
            const error = new Error('Account is not active.');
            error.statusCode = 403;
            return next(error);
        }

        req.userId = user._id.toString();
        req.userRole = user.role;


        return next();
    } catch (error) {
        error.statusCode = 401;
        return next(error);
    }
}; 
