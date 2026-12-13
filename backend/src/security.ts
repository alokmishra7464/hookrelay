import https from "node:https";
import { lookup } from "node:dns/promises";
import ipaddr from "ipaddr.js";

export async function sendWebhook(
  url: string,
  payload: unknown,
  deliveryId: string
) {
  const startedAt = Date.now();
  const signal = AbortSignal.timeout(10_000);
  const target = new URL(url);

  if (
    target.protocol !== "https:" ||
    (target.port && target.port !== "443") ||
    target.username ||
    target.password ||
    target.hash
  ) {
    throw new Error("Unsafe destination URL");
  }

  // Resolve the hostname before connecting.
  const { address } = await lookup(target.hostname, {
    family: 4
  });

  signal.throwIfAborted();

  // Reject private, reserved and other non-public addresses.
  if (ipaddr.parse(address).range() !== "unicast") {
    throw new Error("Destination IP is not allowed");
  }

  const body = JSON.stringify(payload);

  return new Promise<{
    httpStatus: number;
    responseBody: string;
    durationMs: number;
  }>((resolve, reject) => {
    const req = https.request(
      target,
      {
        method: "POST",
        family: 4,
        agent: false,
        signal,

        // Connect only to the IP we already validated.
        lookup: (_hostname, _options, callback) => {
          callback(null, address, 4);
        },

        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
          "X-HookRelay-Delivery-Id": deliveryId
        }
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;

        res.on("data", (chunk: Buffer) => {
          const remaining = 8192 - size;

          if (remaining > 0) {
            const part = chunk.subarray(0, remaining);
            chunks.push(part);
            size += part.length;
          }
        });

        res.on("end", () => {
          resolve({
            httpStatus: res.statusCode ?? 0,
            responseBody: Buffer.concat(chunks).toString("utf8"),
            durationMs: Date.now() - startedAt
          });
        });

        res.on("error", reject);
      }
    );

    req.on("error", reject);
    req.end(body);
  });
}
