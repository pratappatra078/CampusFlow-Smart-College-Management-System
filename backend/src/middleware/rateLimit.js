import { getRedisClient } from "../config/redis.js";

/**
 * Distributed Redis sliding/fixed-window rate limiter with automatic
 * in-memory fallback when Redis is unavailable.
 */
export function createRateLimiter({
  windowMs = 60_000,
  max = 120,
  prefix = "rl",
  message,
} = {}) {
  const memoryHits = new Map();

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of memoryHits.entries()) {
      if (entry.resetAt <= now) {
        memoryHits.delete(key);
      }
    }
  }, Math.min(windowMs, 60_000));
  cleanupTimer.unref();

  return async (req, res, next) => {
    const now = Date.now();
    const ip = req.ip || req.socket?.remoteAddress || "unknown";
    const redis = getRedisClient();

    if (redis) {
      const redisKey = `campusflow:${prefix}:${ip}`;
      try {
        const count = await redis.incr(redisKey);
        if (count === 1) {
          await redis.pExpire(redisKey, windowMs);
        }
        let ttlMs = await redis.pTTL(redisKey);
        if (ttlMs < 0) {
          await redis.pExpire(redisKey, windowMs);
          ttlMs = windowMs;
        }

        const remaining = Math.max(0, max - count);
        res.setHeader("X-RateLimit-Limit", String(max));
        res.setHeader("X-RateLimit-Remaining", String(remaining));
        res.setHeader("X-RateLimit-Reset", String(Math.ceil((now + ttlMs) / 1000)));

        if (count > max) {
          const retryAfterSec = Math.max(1, Math.ceil(ttlMs / 1000));
          res.setHeader("Retry-After", String(retryAfterSec));
          return res.status(429).json({
            error:
              message ||
              `Server is handling high traffic. Please retry in ${retryAfterSec}s.`,
          });
        }
        return next();
      } catch {
        // Fall back to in-memory limiter if Redis errors mid-request
      }
    }

    let entry = memoryHits.get(ip);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      memoryHits.set(ip, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", String(Math.ceil(entry.resetAt / 1000)));

    if (entry.count > max) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSec));
      return res.status(429).json({
        error:
          message ||
          `Server is handling high traffic. Please retry in ${retryAfterSec}s.`,
      });
    }

    return next();
  };
}
