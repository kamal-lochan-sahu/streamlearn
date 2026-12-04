const Bull = require('bull');

// Bull asks Redis for work all the time (about 2 commands per second even when idle). Hosted Redis with a
// monthly command limit (Upstash free: 500K) would run out in days. QUEUE_IDLE_SECONDS makes an idle queue
// check only that often (new jobs still start at once, they wake the waiting worker). Not set = Bull defaults.
const idleSeconds = Number(process.env.QUEUE_IDLE_SECONDS) || 0;
// Bull keys are "<prefix>:<queue name>:...". With a shared Redis every project needs its own prefix, otherwise
// two projects that both have a queue called "notifications" would take each other's jobs.
const bullPrefix = process.env.REDIS_KEY_PREFIX ? `${process.env.REDIS_KEY_PREFIX}:bull` : 'bull';
const quietSettings = idleSeconds
  ? {
      drainDelay: idleSeconds, // how long a waiting worker blocks before asking again
      guardInterval: idleSeconds * 1000, // how often the delayed-jobs list is checked
      stalledInterval: Math.max(30000, idleSeconds * 1000), // how often stuck jobs are looked for
    }
  : {};

// TRANSCODE_ATTEMPTS / TRANSCODE_BACKOFF_MS exist so tests can fail fast; the defaults are for real use.
const transcodingQueue = new Bull('video-transcoding', {
  redis: process.env.REDIS_URL,
  prefix: bullPrefix,
  settings: quietSettings,
  defaultJobOptions: {
    attempts: Number(process.env.TRANSCODE_ATTEMPTS) || 3,
    backoff: { type: 'exponential', delay: Number(process.env.TRANSCODE_BACKOFF_MS) || 5000 },
    removeOnComplete: true,
    removeOnFail: 100, // keep the last 100 failures for debugging, not all of them forever
  },
});

const notificationQueue = new Bull('notifications', {
  redis: process.env.REDIS_URL,
  prefix: bullPrefix,
  settings: quietSettings,
  defaultJobOptions: { attempts: 2, removeOnComplete: true },
});

transcodingQueue.on('global:failed', (jobId, err) => {
  console.error(`Transcoding job ${jobId} failed:`, err);
});

module.exports = { transcodingQueue, notificationQueue };
