const jwt = require('jsonwebtoken');
const User = require('../models/User');

module.exports = async (req, res, next) => {

    const authHeader = req.get('Authorization');

    if (!authHeader) {
        const error = new Error('Not authenticated.');
        error.statusCode = 401;
        return next(error);
    }

    // Guard against malformed headers ("Bearer" missing, no space, etc.)
    // instead of silently passing `undefined` into jwt.verify.
    const [scheme, token] = authHeader.split(' ');

    if (scheme !== 'Bearer' || !token) {
        const error = new Error('Not authenticated.');
        error.statusCode = 401;
        return next(error);
    }

    let decodedToken;

    try {
        decodedToken = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
        err.statusCode = 401;
        return next(err);
    }

    if (!decodedToken) {
        const error = new Error('Not authenticated.');
        error.statusCode = 401;
        return next(error);
    }

    // ==========================================
    // CHECK TOKEN VERSION
    // ==========================================
    // This is what actually makes password-reset / "log out everywhere"
    // effective. Without it, a JWT stays valid for its full 30-day life
    // even after the user resets their password or an admin disables them.
    try {

        const user = await User.findById(decodedToken.userId).select('tokenVersion role status');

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

        // Trust the freshly-loaded role over the token's role claim, in case
        // a role change happened after the token was issued.
        req.userId = decodedToken.userId;
        req.userRole = user.role;

        next();

    } catch (err) {
        err.statusCode = err.statusCode || 500;
        next(err);
    }
};