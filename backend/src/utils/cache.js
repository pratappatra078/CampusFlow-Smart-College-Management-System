import { getRedisClient } from "../config/redis.js";

const KEY_PREFIX = "campusflow:";
const memoryStore = new Map();
const inflight = new Map();

function getFromMemory(key) {
  const entry = memoryStore.get(key);
  if (entry && entry.expiresAt > Date.now()) {
    return entry.value;
  }
  if (entry) {
    memoryStore.delete(key);
  }
  return undefined;
}

function setInMemory(key, value, ttlMs) {
  memoryStore.set(key, { value, expiresAt: Date.now() + ttlMs });
}

/**
 * Distributed Redis cache with single-flight coalescing and automatic
 * in-memory fallback if Redis is unavailable.
 */
export async function getOrSetCache(key, ttlMs, loader) {
  const redis = getRedisClient();
  const fullKey = `${KEY_PREFIX}${key}`;

  if (redis) {
    try {
      const hit = await redis.get(fullKey);
      if (hit !== null) {
        return JSON.parse(hit);
      }
    } catch {
      // Fall through to loader / memory fallback
    }
  } else {
    const memHit = getFromMemory(key);
    if (memHit !== undefined) {
      return memHit;
    }
  }

  if (inflight.has(key)) {
    return inflight.get(key);
  }

  const promise = (async () => {
    try {
      const value = await loader();
      setInMemory(key, value, ttlMs);

      const activeRedis = getRedisClient();
      if (activeRedis) {
        try {
          await activeRedis.set(fullKey, JSON.stringify(value), { PX: ttlMs });
        } catch {
          // Keep in-memory copy if Redis write fails
        }
      }
      return value;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, promise);
  return promise;
}

export async function invalidateCachePrefix(prefix) {
  for (const key of memoryStore.keys()) {
    if (key.startsWith(prefix)) {
      memoryStore.delete(key);
    }
  }

  const redis = getRedisClient();
  if (!redis) return;

  try {
    const matchPattern = `${KEY_PREFIX}${prefix}*`;
    const keysToDelete = [];
    for await (const key of redis.scanIterator({ MATCH: matchPattern, COUNT: 100 })) {
      keysToDelete.push(key);
      if (keysToDelete.length >= 100) {
        await redis.del(keysToDelete.splice(0, keysToDelete.length));
      }
    }
    if (keysToDelete.length > 0) {
      await redis.del(keysToDelete);
    }
  } catch {
    // Best-effort invalidation
  }
}
