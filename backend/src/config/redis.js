import { createClient } from "redis";

let redisClient = null;
let lastErrorLoggedAt = 0;

export async function connectRedis() {
  const redisUrl = process.env.REDIS_URL || "redis://127.0.0.1:6379";
  if (process.env.REDIS_DISABLED === "true") {
    console.log("Redis disabled via REDIS_DISABLED=true; using in-memory fallback.");
    return null;
  }

  const client = createClient({
    url: redisUrl,
    socket: {
      connectTimeout: 2500,
      reconnectStrategy(retries) {
        if (retries > 5) {
          return 15_000;
        }
        return Math.min(retries * 500, 3000);
      },
    },
  });

  client.on("error", (err) => {
    const now = Date.now();
    if (now - lastErrorLoggedAt > 30_000) {
      lastErrorLoggedAt = now;
      console.warn(
        `Redis warning (${err?.message || "connection error"}) — using in-memory fallback until Redis is ready.`
      );
    }
  });

  client.on("ready", () => {
    console.log(`Redis connected: ${redisUrl}`);
  });

  redisClient = client;

  try {
    await Promise.race([
      client.connect(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Redis initial connect timeout")), 2500)
      ),
    ]);
  } catch (err) {
    console.warn(
      `Redis unavailable at startup (${err?.message || "unreachable"}); running with in-memory fallback.`
    );
  }

  return redisClient;
}

export function getRedisClient() {
  if (redisClient && redisClient.isReady) {
    return redisClient;
  }
  return null;
}

export function getRedisStatus() {
  if (process.env.REDIS_DISABLED === "true") return "disabled";
  return redisClient?.isReady ? "connected" : "fallback";
}

export async function disconnectRedis() {
  if (redisClient && redisClient.isOpen) {
    await redisClient.quit().catch(() => {});
  }
}
