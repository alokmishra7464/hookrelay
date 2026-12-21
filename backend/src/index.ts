import "dotenv/config";
import cors from "cors";
import express from "express";
import { pool } from "./db.js";
import { redis } from "./redis.js";
import authRoutes from "./routes/auth.js";
import destinationRoutes from "./routes/destinations.js";
import deliveryRoutes from "./routes/deliveries.js";
import { deliveryQueue } from "./queue.js";

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(express.json({ limit: "100kb" }));

app.use(cors({
  origin: process.env.FRONTEND_URL,
  methods: ["GET", "POST", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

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

const server = app.listen(PORT, () => {
  console.log(`HookRelay running on port ${PORT}`);
});

async function shutdown() {
  console.log("Shutting down API...");

  server.close(async () => {
    try {
      await deliveryQueue.close();
      await redis.quit();
      await pool.end();

      console.log("API shut down cleanly.");
      process.exit(0);
    } catch (error) {
      console.error("API shutdown failed:", error);
      process.exit(1);
    }
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);