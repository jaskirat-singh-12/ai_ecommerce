const { Redis } = require("ioredis");

let redis;

if (process.env.NODE_ENV === "test") {
  // Use ioredis-mock for testing to avoid touching production Redis
  const RedisMock = require("ioredis-mock");
  redis = new RedisMock();
} else {
  // Production Redis connection
  redis = new Redis({
    host: process.env.REDIS_HOST || "127.0.0.1",
    port: process.env.REDIS_PORT ? parseInt(process.env.REDIS_PORT, 10) : 6379,
    password: process.env.REDIS_PASSWORD || undefined,
    lazyConnect: true,
    retryStrategy(times) {
      const delay = Math.min(50 * times, 2000);
      return delay;
    },
  });

  redis.connect().catch((err) => {
    console.warn(
      "Redis not available, continuing without Redis. Error:",
      err && err.message ? err.message : err
    );
  });

  redis.on("error", (err) => {
    console.error(
      "Redis connection error:",
      err && err.message ? err.message : err
    );
  });
}

module.exports = redis;
