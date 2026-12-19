// A text that starts with one of these characters can be run as a formula
// when a CSV file is opened in Excel (CSV injection).
const FORMULA_PREFIXES = ['=', '+', '-', '@', '\t', '\r'];

// Makes a CSV value safe: a single quote in front turns it into plain text.
// Numbers are returned unchanged, so negative numbers stay numbers.
const toSafeCsvValue = (value) => {
    if (value === null || value === undefined) {
        return '';
    }

    if (typeof value !== 'string') {
        return value;
    }

    return FORMULA_PREFIXES.includes(value[0]) ? `'${value}` : value;
};

module.exports = {
    toSafeCsvValue
};
