const { body } = require('express-validator');

const strongPassword = (field) =>
    body(field)
        .isString().withMessage('Password is required.')
        .bail()
        .isLength({ min: 8 }).withMessage('Password must be at least 8 characters.')
        .matches(/[A-Z]/).withMessage('Password must include an uppercase letter.')
        .matches(/[0-9]/).withMessage('Password must include a number.')
        .matches(/[^A-Za-z0-9]/).withMessage('Password must include a special character.');

exports.signupRules = [
    body('email').trim().isEmail().withMessage('A valid email is required.'),
    strongPassword('password')
];

exports.resetPasswordRules = [strongPassword('newPassword')];