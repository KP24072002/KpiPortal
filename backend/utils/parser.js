import { parse as csvParse } from "csv-parse/sync";
import XLSX from "xlsx";

/**
 * Input: Buffer
 * Output: { headers: [], rows: [[],[],...] }
 */

export function parseCSVBufferToTable(buffer) {
  const text = buffer.toString("utf8");
  const records = csvParse(text, {
    bom: true,
    skip_empty_lines: true
  });
  const headers = records.length > 0 ? records[0] : [];
  const rows = records.length > 1 ? records.slice(1) : [];
  return { headers, rows };
}

export function parseXlsxBufferToTable(buffer) {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const firstSheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[firstSheetName];
  const table = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null });
  const headers = table.length > 0 ? (table[0] || []) : [];
  const rows = table.length > 1 ? table.slice(1) : [];
  return { headers, rows };
}
