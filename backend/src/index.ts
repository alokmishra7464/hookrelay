import "dotenv/config";
import express from "express";
import { pool } from "./db.js";
import { redis } from "./redis.js";
import authRoutes from "./routes/auth.js";
import destinationRoutes from "./routes/destinations.js";
import deliveryRoutes from "./routes/deliveries.js";

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(express.json({ limit: "100kb" }));

app.use("/api/auth", authRoutes);
app.use("/api/destinations", destinationRoutes);
app.use("/api/deliveries", deliveryRoutes);

app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    await redis.ping();

    res.status(200).json({
      status: "ok",
      service: "HookRelay",
      postgres: "connected",
      redis: "connected"
    });
  } catch (error) {
    console.error("Health check failed:", error);

    res.status(503).json({
      status: "unavailable"
    });
  }
});

app.listen(PORT, () => {
  console.log(`HookRelay running on port ${PORT}`);
});