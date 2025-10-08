// // routes/plants.js
// import express from "express";
// import { readJSON, writeJSON } from "../utils/fileStore.js";
// import { v4 as uuidv4 } from "uuid";
// import path from "path";
// import { fileURLToPath } from "url";

// // fix __dirname for ES modules
// const __filename = fileURLToPath(import.meta.url);
// const __dirname = path.dirname(__filename);

// const router = express.Router();
// const PLANTS_FILE = path.join(__dirname, "../data", "plants.json");

// // GET all plants
// router.get("/", async (req, res) => {
//   const plants = (await readJSON(PLANTS_FILE, [])) || [];
//   res.json(plants);
// });

// // POST new plant
// router.post("/", async (req, res) => {
//   const { name, code, location } = req.body;
//   if (!name) return res.status(400).json({ error: "name is required" });

//   const plants = (await readJSON(PLANTS_FILE, [])) || [];
//   const newPlant = {
//     id: `plant_${uuidv4()}`,
//     name,
//     code: code || null,
//     location: location || null,
//     createdAt: new Date().toISOString()
//   };

//   plants.push(newPlant);
//   await writeJSON(PLANTS_FILE, plants);

//   res.status(201).json(newPlant);
// });

// // ✅ this must be at the very bottom
// export default router;


// // server/routes/plants.js
import express from "express";
import { v4 as uuidv4 } from "uuid";
import pool from "../db.js"; // make sure this path is correct

const router = express.Router();

/**
 * Ensure table exists on module load.
 * Columns mirror your previous JSON structure:
 * - id: text primary key (we'll insert JS-generated id like `plant_<uuid>`)
 * - name: text not null
 * - code: text (nullable)
 * - location: text (nullable)
 * - created_at: timestamptz
 */
const CREATE_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS plants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT,
  location TEXT,
  created_at TIMESTAMPTZ
);
`;

pool.query(CREATE_TABLE_SQL).catch((err) => {
  console.error("Failed to ensure plants table exists:", err);
});

// GET /api/plants
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, code, location, created_at as "createdAt"
       FROM plants
       ORDER BY created_at DESC NULLS LAST, name ASC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error("GET /api/plants error:", err);
    res.status(500).json({ error: "Failed to fetch plants" });
  }
});

// POST /api/plants
router.post("/", async (req, res) => {
  try {
    const { name, code = null, location = null } = req.body;
    if (!name || typeof name !== "string" || name.trim() === "") {
      return res.status(400).json({ error: "name is required" });
    }

    const id = `plant_${uuidv4()}`;
    const createdAt = new Date().toISOString();

    const insertSql = `
      INSERT INTO plants (id, name, code, location, created_at)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, name, code, location, created_at
    `;

    const values = [id, name.trim(), code, location, createdAt];
    const result = await pool.query(insertSql, values);
    
    // Create a user for the new plant
    try {
      await pool.query(
        `INSERT INTO users (username, password, plant_id) 
         VALUES ($1, $2, $3)`,
        [name.trim(), name.trim(), id] // Using plant name as both username and password
      );
      console.log(`Created user for new plant: ${name.trim()}`);
    } catch (userErr) {
      console.error(`Failed to create user for plant ${name.trim()}:`, userErr.message);
      // Don't fail the plant creation if user creation fails, just log it
    }

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("POST /api/plants error:", err);
    res.status(500).json({ error: "Failed to create plant" });
  }
});

// DELETE /api/plants/:id
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    // First, delete all KPIs associated with this plant
    const kpisResult = await pool.query("SELECT id FROM kpis WHERE plant_id = $1", [id]);
    
    // Delete associated data files for each KPI
    for (const kpi of kpisResult.rows) {
      try {
        const kpiData = await pool.query("SELECT data_file FROM kpis WHERE id = $1", [kpi.id]);
        if (kpiData.rows.length > 0 && kpiData.rows[0].data_file) {
          const filePath = path.resolve(kpiData.rows[0].data_file);
          await fs.unlink(filePath).catch((err) => {
            if (err.code && err.code !== "ENOENT") {
              console.warn("Failed to remove KPI dataFile:", filePath, err.message || err);
            }
          });
        }
      } catch (fileErr) {
        console.warn("Error while attempting to delete KPI data file:", fileErr);
      }
    }
    
    // Delete all KPI-related data from database
    await pool.query("DELETE FROM target_revisions WHERE kpi_id IN (SELECT id FROM kpis WHERE plant_id = $1)", [id]);
    await pool.query("DELETE FROM actions WHERE kpi_id IN (SELECT id FROM kpis WHERE plant_id = $1)", [id]);
    await pool.query("DELETE FROM attributes WHERE kpi_id IN (SELECT id FROM kpis WHERE plant_id = $1)", [id]);
    await pool.query("DELETE FROM charts WHERE kpi_id IN (SELECT id FROM kpis WHERE plant_id = $1)", [id]);
    await pool.query("DELETE FROM kpis WHERE plant_id = $1", [id]);
    
    // Delete users associated with this plant
    await pool.query("DELETE FROM users WHERE plant_id = $1", [id]);
    
    // Finally, delete the plant itself
    const result = await pool.query("DELETE FROM plants WHERE id = $1 RETURNING *", [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Plant not found" });
    }

    res.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/plants/:id error:", err);
    res.status(500).json({ error: "Failed to delete plant" });
  }
});

export default router;
