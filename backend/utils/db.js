/**
 * MongoDB connection helper.
 *
 * Serverless platforms (Vercel) create a new function instance on demand, so we
 * keep the connection promise on `global` to reuse it between invocations and
 * avoid opening a new pool for every request.
 */
const mongoose = require("mongoose");
const logger = require("./logger");

const RETRY_AFTER_MS = 15000;

const cache =
  global.__mongoCache ||
  (global.__mongoCache = {
    promise: null,
    error: null,
    failedAt: 0,
  });

const connectionOptions = {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 8000,
  connectTimeoutMS: 8000,
  socketTimeoutMS: 45000,
  // Fail fast instead of buffering commands for 10s when the DB is down.
  bufferCommands: false,
  // Atlas resolves to IPv6 first on some hosts; force IPv4 for predictable
  // connectivity from serverless runtimes.
  family: 4,
};

function isDBConnected() {
  return mongoose.connection.readyState === 1;
}

function getDBError() {
  return cache.error ? cache.error.message : null;
}

async function connectDB() {
  if (isDBConnected()) return mongoose.connection;

  if (!process.env.MONGO_URI) {
    const err = new Error("MONGO_URI environment variable is not set");
    err.code = "MONGO_URI_MISSING";
    cache.error = err;
    throw err;
  }

  // Do not hammer Atlas on every request while it is unreachable.
  if (cache.error && Date.now() - cache.failedAt < RETRY_AFTER_MS) {
    throw cache.error;
  }

  if (!cache.promise) {
    cache.promise = mongoose
      .connect(process.env.MONGO_URI, connectionOptions)
      .then((instance) => {
        cache.error = null;
        cache.failedAt = 0;
        logger.info("MongoDB connected");
        return instance.connection;
      })
      .catch((err) => {
        cache.error = err;
        cache.failedAt = Date.now();
        cache.promise = null;
        logger.error(`MongoDB connection failed: ${err.message}`);
        throw err;
      });
  }

  return cache.promise;
}

/**
 * Guard for routes that need the database. Returns a clear 503 instead of a
 * generic 500 so the frontend can explain the real problem.
 */
async function ensureDB(req, res, next) {
  if (isDBConnected()) return next();

  try {
    await connectDB();
    return next();
  } catch (err) {
    return res.status(503).json({
      success: false,
      code: "DB_UNAVAILABLE",
      message:
        "Database is temporarily unavailable. Please try again in a moment.",
      ...(process.env.NODE_ENV !== "production" && { detail: err.message }),
    });
  }
}

module.exports = {
  connectDB,
  ensureDB,
  isDBConnected,
  getDBError,
  readyState: () => mongoose.connection.readyState,
};
