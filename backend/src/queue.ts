import { Queue } from "bullmq";
import { redis } from "./redis.js";

export const deliveryQueue = new Queue("deliveries", {
  connection: redis,
  defaultJobOptions: {
    attempts: 5,
    backoff: {
      type: "exponential",
      delay: 5000
    },
    removeOnComplete: {
      age: 86400,
      count: 1000
    },
    removeOnFail: {
      age: 604800,
      count: 5000
    }
  }
});