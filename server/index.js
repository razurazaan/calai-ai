import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import session from "express-session";
import passport from "passport";
import os from "node:os";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import authRoutes from "./routes/auth.js";
import logRoutes from "./routes/logs.js";
import aiRoutes from "./routes/ai.js";
import adminRoutes from "./routes/admin.js";
import billingRoutes from "./routes/billing.js";
import stepRoutes from "./routes/steps.js";
import waterRoutes from "./routes/water.js";
import statsRoutes from "./routes/stats.js";
import appRoutes, { updatesDir } from "./routes/app.js";
import savedMealRoutes from "./routes/savedMeals.js";
import productRoutes from "./routes/products.js";
import { initJwtSecret } from "./middleware/auth.js";
import { loadGeminiKey } from "./utils/geminiKey.js";
import "./utils/googleOAuth.js"; // initialize passport Google strategy

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, "../client/dist");
const clientIndex = path.join(clientDist, "index.html");
const app = express();
app.set("trust proxy", 1);
app.use(cors());
app.use(express.json({ limit: "8mb" })); // food photos arrive as base64

// Session for OAuth
app.use(
  session({
    secret: process.env.SESSION_SECRET || "dev-session-secret",
    resave: false,
    saveUninitialized: false,
    cookie: { secure: process.env.NODE_ENV === "production", maxAge: 10 * 60 * 1000 }, // 10 min
  })
);
app.use(passport.initialize());
app.use(passport.session());

app.get("/api/health", (_req, res) =>
  res.json({ ok: true, ai: Boolean(process.env.GEMINI_API_KEY) })
);
app.use("/api/auth", authRoutes);
app.use("/api/logs", logRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/billing", billingRoutes);
app.use("/api/steps", stepRoutes);
app.use("/api/water", waterRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/app", appRoutes);
app.use("/api/saved-meals", savedMealRoutes);
app.use("/api/products", productRoutes);
app.use("/api", (_req, res) => res.status(404).json({ message: "API route not found" }));

// Live-update bundles for the apps. A bundle's file name contains its version, so it never changes.
app.use("/updates", express.static(updatesDir, { fallthrough: false, immutable: true, maxAge: "365d" }));

app.use(express.static(clientDist));
// SPA fallback - serve index.html for any non-API route
app.use((req, res, next) => {
  if (req.path.startsWith("/api") || req.path.startsWith("/updates")) return next();
  if (!existsSync(clientIndex)) return res.status(404).json({ message: "Not found" });
  res.sendFile(clientIndex, (err) => {
    if (err) next(err);
  });
});

app.use((err, _req, res, _next) => {
  if (err.type === "entity.too.large") {
    return res.status(413).json({ message: "Image is too large. Please use a smaller photo." });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid request body" });
  }
  // Bad input caught by Mongoose (invalid enum value, malformed id): the client's mistake, not a crash
  if (err.name === "ValidationError") {
    return res.status(400).json({ message: `Invalid value for ${Object.keys(err.errors).join(", ")}` });
  }
  if (err.name === "CastError") {
    return res.status(400).json({ message: `Invalid value for ${err.path}` });
  }
  // Log the message/stack only: body-parser errors carry the raw request body (which may be a photo)
  console.error(err.stack || err.message);
  const status = err.status || 500;
  res.status(status).json({ message: status < 500 ? err.message : "Server error" });
});

async function connectDb() {
  const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/calai";
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
    console.log("MongoDB connected successfully");
  } catch (err) {
    if (process.env.NODE_ENV === "production") throw err;
    console.warn(`Could not reach MongoDB (${err.message}).`);
    console.warn("Starting a temporary in-memory MongoDB - data will be lost on restart.");
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    const mem = await MongoMemoryServer.create();
    await mongoose.connect(mem.getUri("calai"));
    console.log("In-memory MongoDB ready");
  }
}

// LAN addresses, so phones running the Expo app on the same Wi-Fi know where to connect
function lanUrls(port) {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((i) => i && i.family === "IPv4" && !i.internal)
    .map((i) => `http://${i.address}:${port}`);
}

const PORT = process.env.PORT || 5050;
const HOST = process.env.HOST || "0.0.0.0"; // all interfaces: reachable from phones on the LAN
connectDb()
  .then(initJwtSecret)
  .then(loadGeminiKey)
  .then(() =>
    app.listen(PORT, HOST, () => {
      console.log(`API running on http://localhost:${PORT}`);
      for (const url of lanUrls(PORT)) console.log(`  on your network: ${url}`);
    })
  )
  .catch((err) => {
    console.error("Failed to start:", err);
    process.exit(1);
  });
