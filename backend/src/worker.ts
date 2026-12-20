import "dotenv/config";
import { Worker, UnrecoverableError } from "bullmq";
import { Redis } from "ioredis";
import { pool } from "./db.js";
import { sendWebhook } from "./security.js";
import { deliveryQueue } from "./queue.js";

const connection = new Redis(process.env.REDIS_URL!, {
  maxRetriesPerRequest: null
});

const worker = new Worker(
  "deliveries",
  async (job) => {
    const { deliveryId } = job.data;

    const result = await pool.query(
      `SELECT d.id, d.payload, d.status,
              dest.url, dest.deleted_at
       FROM deliveries d
       JOIN destinations dest
         ON dest.id = d.destination_id
       WHERE d.id = $1`,
      [deliveryId]
    );

    const delivery = result.rows[0];

    if (!delivery) {
      throw new UnrecoverableError("Delivery not found");
    }

    // Avoid resending an already completed delivery.
    if (["delivered", "failed"].includes(delivery.status)) {
      return;
    }

    if (delivery.deleted_at) {
      await pool.query(
        "UPDATE deliveries SET status = 'failed' WHERE id = $1",
        [deliveryId]
      );

      throw new UnrecoverableError("Destination deleted");
    }

    await pool.query(
      "UPDATE deliveries SET status = 'processing' WHERE id = $1",
      [deliveryId]
    );

    const startedAt = Date.now();

    let httpStatus: number | null = null;
    let responseBody: string | null = null;
    let error: string | null = null;

    try {
      const response = await sendWebhook(
        delivery.url,
        delivery.payload,
        deliveryId
      );

      httpStatus = response.httpStatus;
      responseBody = response.responseBody;

      if (httpStatus < 200 || httpStatus >= 300) {
        error = `HTTP ${httpStatus}`;
      }
    } catch (err) {
      error = err instanceof Error
        ? err.message
        : "Unknown delivery error";
    }

    const attemptNumber = job.attemptsMade + 1;
    const maxAttempts = job.opts.attempts ?? 1;

    const status = !error
      ? "delivered"
      : attemptNumber >= maxAttempts
        ? "failed"
        : "retrying";

    // Save attempt and delivery status atomically.
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      await client.query(
        `INSERT INTO delivery_attempts
         (delivery_id, attempt_number, http_status,
          response_body, error, duration_ms)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (delivery_id, attempt_number)
         DO NOTHING`,
        [
          deliveryId,
          attemptNumber,
          httpStatus,
          responseBody,
          error,
          Date.now() - startedAt
        ]
      );

      await client.query(
        "UPDATE deliveries SET status = $1 WHERE id = $2",
        [status, deliveryId]
      );

      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }

    // BullMQ retries jobs whose processor throws.
    if (error) {
      throw new Error(error);
    }
  },
  {
    connection,
    concurrency: 1
  }
);

worker.on("completed", (job) => {
  console.log(`Job completed: ${job.id}`);
});

worker.on("failed", (job, error) => {
  console.error(`Job failed: ${job?.id}`, error.message);
});

worker.on("error", (error) => {
  console.error("Worker error:", error.message);
});

async function reconcilePendingDeliveries() {
  try {
    const result = await pool.query(
      `SELECT id
       FROM deliveries
       WHERE status IN ('pending', 'retrying', 'processing')
       ORDER BY created_at ASC
       LIMIT 100`
    );

    for (const delivery of result.rows) {
      const existing = await deliveryQueue.getJob(delivery.id);

      if (existing) {
        const state = await existing.getState();

        // Active and waiting jobs are already being handled.
        if (!["failed", "completed"].includes(state)) {
          continue;
        }

        // Recover a job that ended without reaching
        // a terminal database state.
        await existing.remove();
      }

      await deliveryQueue.add(
        "send-webhook",
        { deliveryId: delivery.id },
        { jobId: delivery.id }
      );
    }
  } catch (error) {
    console.error("Queue reconciliation failed:", error);
  }
}

// Run once when the worker starts.
void reconcilePendingDeliveries();

// Check periodically for missing jobs.
setInterval(() => {
  void reconcilePendingDeliveries();
}, 30_000);

console.log("HookRelay worker started");

async function shutdown() {
  console.log("Shutting down worker...");

  try {
    await worker.close();
    await connection.quit();
    await pool.end();

    console.log("Worker shut down cleanly.");
    process.exit(0);
  } catch (error) {
    console.error("Worker shutdown failed:", error);
    process.exit(1);
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
