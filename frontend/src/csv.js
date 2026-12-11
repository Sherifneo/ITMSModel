// Client-side CSV export. The rows are already in the store (the list pages
// export exactly what the user is currently looking at, filters included), so
// no extra round-trip or export endpoint is needed.

// RFC 4180: quote every field, double any embedded quote. Quoting
// unconditionally keeps commas, semicolons, newlines and Arabic text safe.
export function csvCell(value) {
  if (value === null || value === undefined) return '""';
  return `"${String(value).replace(/"/g, '""')}"`;
}

// rows: array of arrays (first row = header). CRLF line endings per the spec.
export function toCsv(rows) {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}

// Triggers a real download of a same-origin generated blob. The BOM makes
// Excel open UTF-8 (and therefore Arabic) correctly instead of mojibake.
export function downloadCsv(filename, rows) {
  const blob = new Blob([`﻿${toCsv(rows)}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Timestamped filename so repeated exports don't overwrite each other.
export const csvFilename = (base) =>
  `${base}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.csv`;
