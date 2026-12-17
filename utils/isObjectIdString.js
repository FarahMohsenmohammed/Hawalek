const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

// True only for a string of exactly 24 hex characters.
// Stricter than mongoose's isValid, which also accepts any 12-character
// string, and it rejects objects such as { $ne: null }.
const isObjectIdString = (value) =>
    typeof value === 'string' && OBJECT_ID_PATTERN.test(value);

module.exports = isObjectIdString;