const {
    COMPARISON_TIME_RANGES
} = require('./placeComparisonConfig');

const EXPORT_FORMATS = Object.freeze({
    XLSX: 'xlsx',
    CSV: 'csv'
});

const EXPORT_FORMAT_DETAILS = Object.freeze({
    [EXPORT_FORMATS.XLSX]: {
        extension: 'xlsx',
        contentType:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    },
    [EXPORT_FORMATS.CSV]: {
        extension: 'csv',
        contentType: 'text/csv; charset=utf-8'
    }
});

// Time ranges of the KPIs and of the visit trends (same as the dashboard).
const EXPORT_TIME_RANGES = Object.freeze(Object.keys(COMPARISON_TIME_RANGES));

module.exports = {
    EXPORT_FORMATS,
    EXPORT_FORMAT_DETAILS,
    EXPORT_TIME_RANGES
};
