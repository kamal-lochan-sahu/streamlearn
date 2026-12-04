const { getRedis } = require('../config/redis');

const DEFAULT_TTL = 60 * 5; // 5 minutes

// REDIS_KEY_PREFIX lets several projects share one Redis database (Upstash free gives one):
// every key of this app starts with "<prefix>:", and clearing by pattern only touches those.
const prefixed = (key) =>
  process.env.REDIS_KEY_PREFIX ? `${process.env.REDIS_KEY_PREFIX}:${key}` : key;

const get = async (key) => {
  const redis = getRedis();
  if (!redis) return null;
  const val = await redis.get(prefixed(key));
  return val ? JSON.parse(val) : null;
};

const set = async (key, value, ttl = DEFAULT_TTL) => {
  const redis = getRedis();
  if (!redis) return;
  await redis.set(prefixed(key), JSON.stringify(value), 'EX', ttl);
};

const del = async (key) => {
  const redis = getRedis();
  if (!redis) return;
  await redis.del(prefixed(key));
};

const delPattern = async (pattern) => {
  const redis = getRedis();
  if (!redis) return;
  const keys = await redis.keys(prefixed(pattern)); // returned keys already carry the prefix
  if (keys.length) await redis.del(...keys);
};

module.exports = { get, set, del, delPattern };
