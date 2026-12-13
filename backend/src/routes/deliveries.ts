import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth } from "../auth.js";
import { deliveryQueue } from "../queue.js";

const router = Router();

router.use(requireAuth);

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

export default router;
