// server/utils/seedUsers.js
import pool from "../db.js";

async function seedUsers() {
  try {
    // Get all plants
    const plantsResult = await pool.query(
      "SELECT id, name FROM plants ORDER BY name"
    );
    
    const plants = plantsResult.rows;
    
    if (plants.length === 0) {
      console.log("No plants found to create users for");
      return;
    }
    
    console.log(`Found ${plants.length} plants. Creating users...`);
    
    // Create a user for each plant using the plant name as both username and password
    for (const plant of plants) {
      try {
        // Check if user already exists
        const existingUser = await pool.query(
          "SELECT id FROM users WHERE username = $1 AND plant_id = $2",
          [plant.name, plant.id]
        );
        
        if (existingUser.rows.length > 0) {
          console.log(`User for plant "${plant.name}" already exists, skipping...`);
          continue;
        }
        
        // Insert new user
        await pool.query(
          `INSERT INTO users (username, password, plant_id) 
           VALUES ($1, $2, $3)`,
          [plant.name, plant.name, plant.id] // Using plant name as both username and password
        );
        
        console.log(`Created user for plant: ${plant.name}`);
      } catch (err) {
        console.error(`Error creating user for plant "${plant.name}":`, err.message);
      }
    }
    
    console.log("User seeding completed");
  } catch (err) {
    console.error("Error seeding users:", err);
  } finally {
    // Close the pool
    await pool.end();
  }
}

// Run the seeding function
seedUsers();