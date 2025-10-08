// import fs from "fs/promises";
// import path from "path";

// async function ensureDir(filePath) {
//   const dir = path.dirname(filePath);
//   await fs.mkdir(dir, { recursive: true });
// }

// export async function readJSON(relPath, fallback = null) {
//   try {
//     const full = path.resolve(relPath);
//     const content = await fs.readFile(full, "utf8");
//     return JSON.parse(content);
//   } catch (err) {
//     if (err.code === "ENOENT") return fallback;
//     throw err;
//   }
// }

// export async function writeJSON(relPath, data) {
//   const full = path.resolve(relPath);
//   await ensureDir(full);
//   await fs.writeFile(full, JSON.stringify(data, null, 2), "utf8");
// }

// export async function fileExists(relPath) {
//   try {
//     await fs.access(path.resolve(relPath));
//     return true;
//   } catch {
//     return false;
//   }
// }


// utils/fileStore.js
import fs from "fs/promises";
import path from "path";

async function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
}

/**
 * Reads JSON from a file at the given relative path.
 * @param {string} relPath - Relative path to the JSON file.
 * @param {any} fallback - Value to return if file doesn't exist or is unreadable.
 * @returns {any} Parsed JSON or fallback value.
 */
export async function readJSON(relPath, fallback = null) {
  try {
    const fullPath = path.resolve(relPath);
    if ((await fileExists(fullPath)) === false) return fallback;

    const content = await fs.readFile(fullPath, "utf8");
    return JSON.parse(content);
  } catch (err) {
    if (err.code === "ENOENT" || err instanceof SyntaxError) return fallback;
    console.error(`Error reading JSON from ${relPath}:`, err);
    throw err;
  }
}

/**
 * Writes JSON data to a file at the given relative path.
 * @param {string} relPath - Relative path to the JSON file.
 * @param {any} data - Data to write as JSON.
 * @returns {Promise<void>}
 */
export async function writeJSON(relPath, data) {
  try {
    const fullPath = path.resolve(relPath);
    await ensureDir(fullPath);
    await fs.writeFile(fullPath, JSON.stringify(data, null, 2), "utf8");
  } catch (err) {
    console.error(`Error writing JSON to ${relPath}:`, err);
    throw err;
  }
}

/**
 * Checks if a file exists at the given relative path.
 * @param {string} relPath - Relative path to the file.
 * @returns {Promise<boolean>} True if file exists, false otherwise.
 */
export async function fileExists(relPath) {
  try {
    await fs.access(path.resolve(relPath));
    return true;
  } catch {
    return false;
  }
}