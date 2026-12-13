const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
require("dotenv").config();

// 🔒 Validate JWT_SECRET before starting server
const { validateOrExit } = require("./utils/validateJwtSecret");
validateOrExit();

const authRoutes = require("./routes/auth");
const orderRoutes = require("./routes/orders");
const productRoutes = require("./routes/products");
const reviewRoutes = require("./routes/reviews");
const wishlistRoutes = require("./routes/wishlist");
const loyaltyRoutes = require("./routes/loyalty");
const activityRoutes = require("./routes/activities");
const adminRoutes = require("./routes/admin");
const settingsRoutes = require("./routes/settings");
const ttsRoutes = require("./routes/tts");
const voiceRoutes = require("./routes/voice");
const stripeRoutes = require("./routes/stripe");

const { errorHandler, notFound } = require("./middleware/errorHandler");
const { chatWithTools } = require("./services/chatService");
const { limiter, helmet, mongoSanitize, hpp } = require("./middleware/security");
const logger = require("./utils/logger");
const { connectDB, ensureDB, isDBConnected, getDBError } = require("./utils/db");

const app = express();
app.set("trust proxy", 1);

// 🔒 Security Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:", "http:"],
      scriptSrc: ["'self'", "https://js.stripe.com"],
      frameSrc: ["https://js.stripe.com"]
    }
  }
}));

// 🟢 Middleware
// Stripe signs the raw request body, so the webhook has to be registered
// before the global JSON parser rewrites it. Everything else stays parsed.
app.post(
  "/api/v1/stripe/webhook",
  express.raw({ type: "application/json" }),
  stripeRoutes.webhookHandler
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());

// CORS configuration - allow the deployed frontend(s) and local development.
const parseOrigins = (value) =>
  String(value || "")
    .split(",")
    .map((entry) => entry.trim().replace(/\/+$/, ""))
    .filter(Boolean);

const knownProductionOrigins = [
  "https://velocitas-ehvt.vercel.app",
  "https://velocitas-eta.vercel.app",
  "https://velocitas.vercel.app",
];

const configuredOrigins = [
  ...parseOrigins(process.env.FRONTEND_URLS),
  ...parseOrigins(process.env.FRONTEND_URL),
];

const allowedOrigins =
  process.env.NODE_ENV === "production"
    ? [...new Set([...configuredOrigins, ...knownProductionOrigins])]
    : [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:5173",
        ...configuredOrigins,
      ];

const isAllowedOrigin = (origin) => {
  if (!origin) return true; // same-origin / server-to-server / curl
  if (allowedOrigins.includes(origin)) return true;
  // Vercel preview deployments: https://<project>-<hash>-<team>.vercel.app
  if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) return true;
  if (process.env.NODE_ENV !== "production" && /^http:\/\/localhost(:\d+)?$/.test(origin)) {
    return true;
  }
  return false;
};

app.use(
  cors({
    origin(origin, callback) {
      // Answer with `false` instead of throwing so the API only omits the CORS
      // headers; throwing here would surface as a misleading 500 error.
      callback(null, isAllowedOrigin(origin));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
    credentials: true,
    maxAge: 86400,
  })
);

// Express 5 exposes req.query as a getter-only property, so the stock
// express-mongo-sanitize middleware (`req.query = ...`) throws a TypeError
// on every request. Apply the same sanitizer against the writable parts of
// the request, and re-define req.query in place to preserve protection.
const sanitizeRequest = (req, res, next) => {
  try {
    const { sanitize } = mongoSanitize;
    ["body", "params", "headers"].forEach((key) => {
      if (req[key] && typeof req[key] === "object") {
        req[key] = sanitize(req[key]);
      }
    });
    if (req.query && typeof req.query === "object") {
      Object.defineProperty(req, "query", {
        value: sanitize({ ...req.query }),
        configurable: true,
        writable: true,
      });
    }
  } catch (err) {
    console.error("Request sanitization error:", err.message);
  }
  next();
};

// Sanitize data
app.use(sanitizeRequest);

// Prevent HTTP Parameter Pollution
app.use(hpp());

// Health check (registered before the global API limiter and the DB guard).
app.get(["/api/health", "/api/v1/health"], async (req, res) => {
  if (!isDBConnected()) {
    try {
      await connectDB();
    } catch (err) {
      // Reported through getDBError() below
    }
  }

  const dbConnected = isDBConnected();
  res.status(dbConnected ? 200 : 503).json({
    status: dbConnected ? "healthy" : "degraded",
    version: "1.0.0",
    environment: process.env.NODE_ENV || "development",
    mongodb: dbConnected ? "connected" : "disconnected",
    dbError: getDBError(),
    hasMongoUri: Boolean(process.env.MONGO_URI),
    hasJwtSecret: Boolean(process.env.JWT_SECRET),
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// Rate limiting
app.use("/api/", limiter);

// HTTP request logger
if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
} else {
  app.use(morgan("combined", {
    stream: { write: (message) => logger.info(message.trim()) }
  }));
}

// API Routes - v1
app.use("/api/v1/auth", ensureDB, authRoutes);
app.use("/api/v1/orders", ensureDB, orderRoutes);
app.use("/api/v1/products", ensureDB, productRoutes);
app.use("/api/v1/reviews", ensureDB, reviewRoutes);
app.use("/api/v1/wishlist", ensureDB, wishlistRoutes);
app.use("/api/v1/loyalty", ensureDB, loyaltyRoutes);
app.use("/api/v1/activities", ensureDB, activityRoutes);
app.use("/api/v1/settings", ensureDB, settingsRoutes);
app.use("/api/v1/admin", ensureDB, adminRoutes);
app.use("/api/v1/stripe", ensureDB, stripeRoutes.router);
app.use("/api/v1", ttsRoutes);
app.use("/api/v1", voiceRoutes);

// Keep backward compatibility
app.use("/api/auth", ensureDB, authRoutes);
app.use("/api/orders", ensureDB, orderRoutes);
app.use("/api/products", ensureDB, productRoutes);

// 🤖 AI Chat Route
app.post("/api/chat", async (req, res) => {
  try {
    const { messages, system } = req.body;
    const result = await chatWithTools({
      messages: messages || [],
      system: system || "You are a helpful assistant.",
    });
    res.json({ content: [{ text: result.text }], actions: result.actions || [] });
  } catch (err) {
    console.error("Chat error:", err.status, err.message);
    res.status(500).json({
      error: { message: err.message || "Chat request failed" }
    });
  }
});

// 🟢 Root + health check
app.get("/", (req, res) => {
  res.json({ status: "API WORKING 🚀", version: "1.0.0" });
});

// 404 handler
app.use(notFound);

// Error handler (must be last)
app.use(errorHandler);

// 🟢 Connect to MongoDB once per instance (reused across serverless invocations)
connectDB().catch((err) => {
  console.error("MongoDB Error ❌:", err.message);
});

// Handle MongoDB connection errors after initial connection
mongoose.connection.on("error", (err) => {
  logger.error("MongoDB error:", err);
});

mongoose.connection.on("disconnected", () => {
  logger.warn("MongoDB disconnected");
});

// 🟢 PORT (local / Railway only, not on Vercel)
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 3000;

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT} 🚀`);
    logger.info(`Server started on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
  });

  process.on("SIGTERM", () => {
    logger.info("SIGTERM signal received: closing HTTP server");
    server.close(() => {
      logger.info("HTTP server closed");
      mongoose.connection.close(false, () => {
        logger.info("MongoDB connection closed");
        process.exit(0);
      });
    });
  });

  process.on("unhandledRejection", (err) => {
    logger.error("Unhandled Promise Rejection:", err);
    server.close(() => process.exit(1));
  });
}

// Vercel needs the app exported
module.exports = app;
