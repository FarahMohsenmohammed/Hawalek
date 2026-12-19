const ExcelJS = require('exceljs');
const { toSafeCsvValue } = require('../utils/spreadsheetCell');

const MIN_COLUMN_WIDTH = 10;
const MAX_COLUMN_WIDTH = 50;

// ==========================================
// CSV
// ==========================================

const toCsvField = (value) => {
    const text = String(toSafeCsvValue(value));

    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

// All tables in one file. Every table has a title line, a header line and its
// rows. A blank line separates two tables.
// The BOM at the start makes Excel read Arabic names correctly.
const renderCsv = (tables) => {
    const lines = [];

    tables.forEach((table, index) => {
        if (index > 0) {
            lines.push('');
        }

        lines.push(toCsvField(table.title));
        lines.push(table.columns.map(toCsvField).join(','));
        table.rows.forEach(row => lines.push(row.map(toCsvField).join(',')));
    });

    return Buffer.from(`\uFEFF${lines.join('\r\n')}\r\n`, 'utf8');
};

// ==========================================
// EXCEL
// ==========================================

const calculateColumnWidth = (table, columnIndex) => {
    const longest = Math.max(
        String(table.columns[columnIndex]).length,
        ...table.rows.map(row => String(row[columnIndex] ?? '').length)
    );

    return Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, longest + 2));
};

// One worksheet per table, with a bold header row that stays visible.
// Text is stored as text by Excel, so no formula can be run from a cell.
const renderXlsx = async (tables, { generatedAt = new Date() } = {}) => {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Hawalek';
    workbook.created = generatedAt;

    tables.forEach(table => {
        const sheet = workbook.addWorksheet(table.name);

        sheet.columns = table.columns.map((header, index) => ({
            header,
            key: `column${index}`,
            width: calculateColumnWidth(table, index)
        }));

        table.rows.forEach(row => sheet.addRow(row.map(value => value ?? '')));

        sheet.getRow(1).font = { bold: true };
        sheet.views = [{ state: 'frozen', ySplit: 1 }];
    });

    return Buffer.from(await workbook.xlsx.writeBuffer());
};

module.exports = {
    renderCsv,
    renderXlsx
};
