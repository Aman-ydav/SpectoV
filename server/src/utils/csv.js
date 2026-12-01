// CSV building with formula-injection protection: a cell starting with = + - @ tab or CR
// would be executed as a formula by Excel/Sheets, so it is prefixed with an apostrophe.
const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value) {
    let s = value === null || value === undefined ? "" : String(value);
    if (FORMULA_START.test(s)) s = `'${s}`;
    if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
    return s;
}

export function toCsv(rows) {
    return rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

// Safe file name for Content-Disposition
export function safeFileName(name) {
    return String(name)
        .normalize("NFKD")
        .replace(/[^\w.\- ]+/g, "")
        .trim()
        .replace(/\s+/g, "-")
        .slice(0, 80) || "report";
}
