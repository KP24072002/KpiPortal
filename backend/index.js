// index.js
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

// Routers
import plantsRouter from "./routes/plants.js";
import kpisRouter from "./routes/kpis.js";
import uploadsRouter from "./routes/uploads.js";
import authRouter from "./routes/auth.js";

// Load env
dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Fix __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);



// Serve static files from /uploads_raw
app.use("/uploads_raw", express.static(path.join(__dirname, "uploads_raw")));




// API routes
app.use("/api/plants", plantsRouter);
app.use("/api/kpis", kpisRouter);
app.use("/api/uploads", uploadsRouter);
app.use("/api/auth", authRouter);



// ✅ Go up one folder from server → reach client/dist
app.use(express.static(path.join(__dirname, "../client/dist")));



// ✅ Root route
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../client/dist", "index.html"));
});







// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT,"0.0.0.0", () => {
  console.log(`✅ Server running on http://0.0.0.0:${PORT}`);
});


