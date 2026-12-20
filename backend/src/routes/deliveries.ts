import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth } from "../auth.js";
import { deliveryQueue } from "../queue.js";

const router = Router();

router.use(requireAuth);

function isValidId(id: string) {
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
}

router.post("/", async (req, res) => {
  const { destinationId, payload } = req.body ?? {};
  const userId = res.locals.userId;

  if (
    typeof destinationId !== "string" ||
    !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(destinationId) ||
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload)
  ) {
    res.status(400).json({
      message: "Valid destinationId and JSON object payload required"
    });
    return;
  }

  const payloadSize = Buffer.byteLength(
    JSON.stringify(payload),
    "utf8"
  );

  if (payloadSize > 64 * 1024) {
    res.status(413).json({
      message: "Payload must not exceed 64KB"
    });
    return;
  }

  try {
    const result = await pool.query(
      `INSERT INTO deliveries (user_id, destination_id, payload)
       SELECT user_id, id, $3::jsonb
       FROM destinations
       WHERE id = $1
         AND user_id = $2
         AND deleted_at IS NULL
       RETURNING id, status, created_at`,
      [destinationId, userId, JSON.stringify(payload)]
    );

    const delivery = result.rows[0];

    if (!delivery) {
      res.status(404).json({
        message: "Destination not found"
      });
      return;
    }

    try {
      await deliveryQueue.add(
        "send-webhook",
        { deliveryId: delivery.id },
        { jobId: delivery.id }
      );
    } catch (error) {
      console.error("Enqueue failed:", delivery.id, error);

      res.status(503).json({
        message: "Delivery saved but queue confirmation failed",
        deliveryId: delivery.id
      });
      return;
    }

    res.status(202).json(delivery);
  } catch (error) {
    console.error("Event submission failed:", error);

    res.status(500).json({
      message: "Failed to submit event"
    });
  }
});

router.get("/", async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT d.id, d.status, d.created_at,
              d.destination_id, d.replay_of,
              dest.name AS destination_name
       FROM deliveries d
       JOIN destinations dest
         ON dest.id = d.destination_id
       WHERE d.user_id = $1
       ORDER BY d.created_at DESC
       LIMIT 50`,
      [res.locals.userId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error("List deliveries failed:", error);
    res.status(500).json({
      message: "Failed to fetch deliveries"
    });
  }
});

router.get("/:id", async (req, res) => {
  const { id } = req.params;

  if (!isValidId(id)) {
    res.status(400).json({ message: "Invalid delivery ID" });
    return;
  }

  try {
    const result = await pool.query(
      `SELECT d.*, dest.name AS destination_name,
              dest.url AS destination_url
       FROM deliveries d
       JOIN destinations dest
         ON dest.id = d.destination_id
       WHERE d.id = $1 AND d.user_id = $2`,
      [id, res.locals.userId]
    );

    const delivery = result.rows[0];

    if (!delivery) {
      res.status(404).json({ message: "Delivery not found" });
      return;
    }

    const attempts = await pool.query(
      `SELECT * FROM delivery_attempts
       WHERE delivery_id = $1
       ORDER BY attempt_number ASC`,
      [id]
    );

    res.json({
      ...delivery,
      attempts: attempts.rows
    });
  } catch (error) {
    console.error("Delivery details failed:", error);
    res.status(500).json({
      message: "Failed to fetch delivery details"
    });
  }
});

router.post("/:id/replay", async (req, res) => {
  const { id } = req.params;
  const userId = res.locals.userId;

  if (!isValidId(id)) {
    res.status(400).json({ message: "Invalid delivery ID" });
    return;
  }

  try {
    const result = await pool.query(
      `INSERT INTO deliveries
         (user_id, destination_id, payload, replay_of)
       SELECT d.user_id, d.destination_id, d.payload, d.id
       FROM deliveries d
       JOIN destinations dest
         ON dest.id = d.destination_id
       WHERE d.id = $1
         AND d.user_id = $2
         AND d.status = 'failed'
         AND dest.deleted_at IS NULL
       RETURNING id, status, replay_of, created_at`,
      [id, userId]
    );

    const delivery = result.rows[0];

    if (!delivery) {
      res.status(404).json({
        message: "Replayable delivery not found"
      });
      return;
    }

    try {
      await deliveryQueue.add(
        "send-webhook",
        { deliveryId: delivery.id },
        { jobId: delivery.id }
      );
    } catch (error) {
      console.error("Replay enqueue failed:", error);

      res.status(503).json({
        message: "Replay saved but queue confirmation failed",
        deliveryId: delivery.id
      });
      return;
    }

    res.status(202).json(delivery);
  } catch (error) {
    console.error("Replay failed:", error);
    res.status(500).json({
      message: "Failed to replay delivery"
    });
  }
});

export default router;
