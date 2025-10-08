// import express from "express";
// import multer from "multer";
// import path from "path";
// import fs from "fs/promises";
// import { parseCSVBufferToTable, parseXlsxBufferToTable } from "../utils/parser.js";
// import { readJSON, writeJSON } from "../utils/fileStore.js";

// const router = express.Router();
// const upload = multer({ dest: "temp_uploads/" });

// // Upload endpoint for KPI
// router.post("/:kpiId/upload", upload.single("file"), async (req, res) => {
//   try {
//     const file = req.file;
//     if (!file) return res.status(400).json({ error: "file required" });

//     // read temp file buffer
//     const buffer = await fs.readFile(file.path);
//     const lower = (file.originalname || "").toLowerCase();

//     // parse according to extension/mimetype
//     let parsed;
//     if (lower.endsWith(".csv") || (file.mimetype && file.mimetype.includes("csv"))) {
//       parsed = parseCSVBufferToTable(buffer);
//     } else if (lower.endsWith(".xlsx") || lower.endsWith(".xls") || (file.mimetype && file.mimetype.includes("excel"))) {
//       parsed = parseXlsxBufferToTable(buffer);
//     } else {
//       parsed = parseCSVBufferToTable(buffer);
//     }

//     // store raw file (versioned)
//     const now = new Date().toISOString().replace(/[:.]/g, "-");
//     const rawFilename = `${req.params.kpiId}_${now}_${file.originalname}`;
//     await fs.mkdir("uploads_raw", { recursive: true });
//     await fs.copyFile(file.path, path.join("uploads_raw", rawFilename));
//     // remove temp file
//     await fs.unlink(file.path);

//     // create parsed upload object
//     const uploadObj = {
//       kpiId: req.params.kpiId,
//       uploadedAt: new Date().toISOString(),
//       headers: parsed.headers,
//       rows: parsed.rows
//     };

//     const dataFile = path.join("data", "uploads", `${req.params.kpiId}.json`);
//     await writeJSON(dataFile, uploadObj);

//     res.json({
//       success: true,
//       meta: { rawFilename },
//       parsed: { headers: parsed.headers, rowCount: parsed.rows.length }
//     });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: "upload failed", details: String(err) });
//   }
// });

// // preview first N rows
// router.get("/:kpiId/preview", async (req, res) => {
//   const limit = parseInt(req.query.limit || "5", 10);
//   const dataFile = path.join("data", "uploads", `${req.params.kpiId}.json`);
//   const parsed = (await readJSON(dataFile, null));
//   if (!parsed) return res.status(404).json({ error: "No uploaded data found" });
//   res.json({
//     headers: parsed.headers,
//     rows: parsed.rows.slice(0, limit),
//     totalRows: parsed.rows.length
//   });
// });

// export default router;


// // server/routes/uploads.js
// import express from "express";
// import multer from "multer";
// import path from "path";
// import fs from "fs/promises";
// import { parseCSVBufferToTable, parseXlsxBufferToTable } from "../utils/parser.js";
// import { readJSON, writeJSON } from "../utils/fileStore.js";

// const router = express.Router();
// const upload = multer({ dest: "temp_uploads/" });

// /**
//  * Convert an Excel serial to JS Date.
//  */
// function excelSerialToJSDate(serial) {
//   const n = Number(serial);
//   if (!Number.isFinite(n)) return null;
//   // Excel epoch conversion
//   const ms = Math.round((n - 25569) * 86400 * 1000);
//   const d = new Date(ms);
//   return isFinite(d.getTime()) ? d : null;
// }

// /** Format Date -> YYYY-MM-DD */
// function formatDateToISO(date) {
//   if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
//   return date.toISOString().slice(0, 10);
// }

// /** Try parse a value to a date and return ISO string or null */
// function tryParseToISO(val) {
//   if (val === undefined || val === null || String(val).trim() === "") return null;

//   if (val instanceof Date) return formatDateToISO(val);

//   if (typeof val === "number" && Number.isFinite(val)) {
//     const d1 = excelSerialToJSDate(val);
//     if (d1) return formatDateToISO(d1);
//     const d2 = new Date(val);
//     if (isFinite(d2.getTime())) return formatDateToISO(d2);
//     return null;
//   }

//   const s = String(val).trim();
//   // try native parse first
//   const parsed = Date.parse(s);
//   if (!Number.isNaN(parsed)) return new Date(parsed).toISOString().slice(0, 10);

//   // try numeric-like string (excel serial)
//   const n = Number(s);
//   if (!Number.isNaN(n) && Number.isFinite(n)) {
//     const d = excelSerialToJSDate(n);
//     if (d) return formatDateToISO(d);
//   }

//   return null;
// }

// /** Heuristic: does header look like date/time column? (case-insensitive) */
// function headerLooksLikeDate(header) {
//   if (!header) return false;
//   const h = String(header).toLowerCase();
//   return /\b(date|time|day|month|year|timestamp)\b/.test(h);
// }

// /**
//  * Convert only columns whose headers look like date/time.
//  * Returns converted rows and list of converted column indexes.
//  */
// function convertDateColumnsUsingHeadersOnly(headers, rows) {
//   const rowsCopy = rows.map(r => Array.from(r));
//   const convertedCols = [];

//   for (let ci = 0; ci < headers.length; ci++) {
//     const header = headers[ci];
//     if (!headerLooksLikeDate(header)) continue; // IMPORTANT: skip if header does not indicate date

//     let anyConverted = false;
//     for (let r = 0; r < rowsCopy.length; r++) {
//       const old = rowsCopy[r][ci];
//       const iso = tryParseToISO(old);
//       if (iso) {
//         rowsCopy[r][ci] = iso;
//         anyConverted = true;
//       } else {
//         // keep original (or empty string)
//         rowsCopy[r][ci] = old === undefined || old === null ? "" : old;
//       }
//     }

//     if (anyConverted) convertedCols.push(ci);
//   }

//   return { rows: rowsCopy, convertedCols };
// }

// // Upload endpoint for KPI
// router.post("/:kpiId/upload", upload.single("file"), async (req, res) => {
//   let tempPath = null;
//   try {
//     const file = req.file;
//     if (!file) return res.status(400).json({ error: "file required" });

//     tempPath = file.path;
//     const buffer = await fs.readFile(tempPath);
//     const lower = (file.originalname || "").toLowerCase();

//     // parse using your parsers
//     let parsed;
//     if (lower.endsWith(".csv") || (file.mimetype && file.mimetype.includes("csv"))) {
//       parsed = parseCSVBufferToTable(buffer);
//     } else if (lower.endsWith(".xlsx") || lower.endsWith(".xls") || (file.mimetype && file.mimetype.includes("excel"))) {
//       parsed = parseXlsxBufferToTable(buffer);
//     } else {
//       parsed = parseCSVBufferToTable(buffer);
//     }

//     // normalize parsed shape
//     const headers = Array.isArray(parsed.headers) ? parsed.headers.map(h => (h === undefined || h === null ? "" : String(h))) : [];
//     const rows = Array.isArray(parsed.rows) ? parsed.rows.map(r => Array.from(r)) : [];

//     // --- NEW: only convert columns where header suggests date/time ---
//     const { rows: convertedRows, convertedCols } = convertDateColumnsUsingHeadersOnly(headers, rows);

//     // store raw file (versioned)
//     const now = new Date().toISOString().replace(/[:.]/g, "-");
//     const rawDir = path.join("uploads_raw");
//     await fs.mkdir(rawDir, { recursive: true });
//     const rawFilename = `${req.params.kpiId}_${now}_${file.originalname}`;
//     const rawFileDest = path.join(rawDir, rawFilename);
//     await fs.copyFile(tempPath, rawFileDest);

//     // remove temp file
//     await fs.unlink(tempPath);
//     tempPath = null;

//     // create parsed upload object and save into data/uploads/<kpiId>.json
//     const uploadObj = {
//       kpiId: req.params.kpiId,
//       uploadedAt: new Date().toISOString(),
//       headers,
//       rows: convertedRows
//     };

//     const dataDir = path.join("data", "uploads");
//     await fs.mkdir(dataDir, { recursive: true });
//     const dataFile = path.join(dataDir, `${req.params.kpiId}.json`);
//     await writeJSON(dataFile, uploadObj);

//     // respond with parsed summary
//     res.json({
//       success: true,
//       meta: { rawFilename, convertedCols },
//       parsed: { headers: uploadObj.headers, rowCount: uploadObj.rows.length }
//     });
//   } catch (err) {
//     console.error("Upload error:", err);
//     if (tempPath) {
//       try { await fs.unlink(tempPath); } catch (e) { /* ignore */ }
//     }
//     res.status(500).json({ error: "upload failed", details: String(err) });
//   }
// });

// // preview first N rows
// router.get("/:kpiId/preview", async (req, res) => {
//   const limit = parseInt(req.query.limit || "5", 10);
//   const dataFile = path.join("data", "uploads", `${req.params.kpiId}.json`);
//   const parsed = (await readJSON(dataFile, null));
//   if (!parsed) return res.status(404).json({ error: "No uploaded data found" });
//   res.json({
//     headers: parsed.headers,
//     rows: parsed.rows.slice(0, limit),
//     totalRows: parsed.rows.length
//   });
// });

// export default router;


// server/routes/uploads.js
import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs/promises";
import pool from "../db.js";
import { parseCSVBufferToTable, parseXlsxBufferToTable } from "../utils/parser.js";
import { readJSON, writeJSON } from "../utils/fileStore.js";

const router = express.Router();
const upload = multer({ dest: "temp_uploads/" });

/**
 * Convert an Excel serial to JS Date.
 */
function excelSerialToJSDate(serial) {
  const n = Number(serial);
  if (!Number.isFinite(n)) return null;
  const ms = Math.round((n - 25569) * 86400 * 1000);
  const d = new Date(ms);
  return isFinite(d.getTime()) ? d : null;
}

/** Format Date -> YYYY-MM-DD */
function formatDateToISO(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

/** Try parse a value to a date and return ISO string or null */
function tryParseToISO(val) {
  if (val === undefined || val === null || String(val).trim() === "") return null;

  if (val instanceof Date) return formatDateToISO(val);

  if (typeof val === "number" && Number.isFinite(val)) {
    const d1 = excelSerialToJSDate(val);
    if (d1) return formatDateToISO(d1);
    const d2 = new Date(val);
    if (isFinite(d2.getTime())) return formatDateToISO(d2);
    return null;
  }

  const s = String(val).trim();
  const parsed = Date.parse(s);
  if (!Number.isNaN(parsed)) return new Date(parsed).toISOString().slice(0, 10);

  const n = Number(s);
  if (!Number.isNaN(n) && Number.isFinite(n)) {
    const d = excelSerialToJSDate(n);
    if (d) return formatDateToISO(d);
  }

  return null;
}

/** Heuristic: does header look like date/time column? (case-insensitive) */
function headerLooksLikeDate(header) {
  if (!header) return false;
  const h = String(header).toLowerCase();
  return /\b(date|time|day|month|year|timestamp)\b/.test(h);
}

/**
 * Convert only columns whose headers look like date/time.
 * Returns converted rows and list of converted column indexes.
 */
function convertDateColumnsUsingHeadersOnly(headers, rows) {
  const rowsCopy = rows.map(r => Array.from(r));
  const convertedCols = [];

  for (let ci = 0; ci < headers.length; ci++) {
    if (!headerLooksLikeDate(headers[ci])) continue;

    let anyConverted = false;
    for (let r = 0; r < rowsCopy.length; r++) {
      const old = rowsCopy[r][ci];
      const iso = tryParseToISO(old);
      if (iso) {
        rowsCopy[r][ci] = iso;
        anyConverted = true;
      } else {
        rowsCopy[r][ci] = old === undefined || old === null ? "" : old;
      }
    }

    if (anyConverted) convertedCols.push(ci);
  }

  return { rows: rowsCopy, convertedCols };
}

// Upload endpoint for KPI
router.post("/:kpiId/upload", upload.single("file"), async (req, res) => {
  let tempPath = null;
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: "file required" });

    tempPath = file.path;
    const buffer = await fs.readFile(tempPath);
    const lower = (file.originalname || "").toLowerCase();

    let parsed;
    if (lower.endsWith(".csv") || (file.mimetype && file.mimetype.includes("csv"))) {
      parsed = parseCSVBufferToTable(buffer);
    } else if (lower.endsWith(".xlsx") || lower.endsWith(".xls") || (file.mimetype && file.mimetype.includes("excel"))) {
      parsed = parseXlsxBufferToTable(buffer);
    } else {
      return res.status(400).json({ error: "Unsupported file format" });
    }

    const headers = Array.isArray(parsed.headers) ? parsed.headers.map(h => (h === undefined || h === null ? "" : String(h).trim())) : [];
    const rows = Array.isArray(parsed.rows) ? parsed.rows.map(r => Array.from(r)) : [];

    const { rows: convertedRows, convertedCols } = convertDateColumnsUsingHeadersOnly(headers, rows);

    const now = new Date().toISOString().replace(/[:.]/g, "-");
    const rawDir = path.join("uploads_raw");
    await fs.mkdir(rawDir, { recursive: true });
    const rawFilename = `${req.params.kpiId}_${now}_${file.originalname}`;
    const rawFileDest = path.join(rawDir, rawFilename);
    await fs.copyFile(tempPath, rawFileDest);

    await fs.unlink(tempPath);
    tempPath = null;

    const uploadObj = {
      kpiId: req.params.kpiId,
      uploadedAt: new Date().toISOString(),
      headers,
      rows: convertedRows,
    };

    const dataDir = path.join("data", "uploads");
    await fs.mkdir(dataDir, { recursive: true });
    const dataFile = path.join(dataDir, `${req.params.kpiId}.json`);
    await writeJSON(dataFile, uploadObj);

    // Update kpis table with data_file path
    await pool.query(
      "UPDATE kpis SET data_file = $1 WHERE id = $2",
      [dataFile, req.params.kpiId]
    );

    res.json({
      success: true,
      meta: { rawFilename, convertedCols },
      parsed: { headers: uploadObj.headers, rowCount: uploadObj.rows.length },
    });
  } catch (err) {
    console.error("Upload error:", err);
    if (tempPath) {
      try { await fs.unlink(tempPath); } catch (e) { /* ignore */ }
    }
    res.status(500).json({ error: "upload failed", details: String(err) });
  }
});

// Preview first N rows
router.get("/:kpiId/preview", async (req, res) => {
  try {
    const { kpiId } = req.params;
    const limit = parseInt(req.query.limit || "5", 10);

    // Fetch the data_file path from kpis table
    const kpiRes = await pool.query("SELECT data_file FROM kpis WHERE id = $1", [kpiId]);
    if (kpiRes.rowCount === 0) return res.status(404).json({ error: "KPI not found" });

    const dataFile = kpiRes.rows[0].data_file;
    if (!dataFile) return res.status(400).json({ error: "No data file associated with KPI" });

    const absolutePath = path.resolve(dataFile);
    const parsed = await readJSON(absolutePath, null);
    if (!parsed) return res.status(404).json({ error: "No uploaded data found" });

    res.json({
      headers: parsed.headers || [],
      rows: (parsed.rows || []).slice(0, limit),
      totalRows: (parsed.rows || []).length,
    });
  } catch (err) {
    console.error("GET /uploads/:kpiId/preview error", err.stack);
    if (err.code === "ENOENT") {
      return res.status(404).json({ error: "Data file not found" });
    }
    if (err instanceof SyntaxError) {
      return res.status(500).json({ error: "Invalid JSON in data file" });
    }
    res.status(500).json({ error: "Server error" });
  }
});

export default router;

