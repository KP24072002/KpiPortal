// server/routes/auth.js
import express from "express";
import pool from "../db.js";

const router = express.Router();

/**
 * Ensure users table exists
 */
const CREATE_USERS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  plant_id TEXT REFERENCES plants(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`;

pool.query(CREATE_USERS_TABLE_SQL).catch((err) => {
  console.error("Failed to ensure users table exists:", err);
});

/**
 * POST /api/auth/login
 * Authenticate user with username/password and return plant access
 * Password is validated against plant name (case-insensitive)
 */
router.post("/login", async (req, res) => {
  try {
    const { username, password, plantId } = req.body;
    
    if (!username || !password || !plantId) {
      return res.status(400).json({ 
        error: "Username, password, and plant ID are required" 
      });
    }

    // Find user with matching username
    const userResult = await pool.query(
      "SELECT id, username, plant_id FROM users WHERE username = $1",
      [username]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({ 
        error: "Invalid credentials" 
      });
    }

    const user = userResult.rows[0];
    
    // Check if user has access to the specified plant
    if (user.plant_id !== plantId) {
      return res.status(403).json({ 
        error: "User does not have access to this plant" 
      });
    }

    // Get plant information for password validation
    const plantResult = await pool.query(
      "SELECT id, name, code, location FROM plants WHERE id = $1",
      [plantId]
    );

    if (plantResult.rows.length === 0) {
      return res.status(404).json({ 
        error: "Plant not found" 
      });
    }

    const plant = plantResult.rows[0];
    
    // Validate password against plant name (case-insensitive)
    const expectedPassword = plant.name?.toLowerCase();
    const enteredPassword = password.trim().toLowerCase();
    
    if (enteredPassword !== expectedPassword) {
      return res.status(401).json({ 
        error: `Invalid password. Please enter the plant name: "${plant.name}".` 
      });
    }

    res.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        plantId: user.plant_id
      },
      plant: {
        id: plant.id,
        name: plant.name,
        code: plant.code,
        location: plant.location
      }
    });
  } catch (err) {
    console.error("POST /api/auth/login error:", err);
    res.status(500).json({ error: "Authentication failed" });
  }
});

export default router;