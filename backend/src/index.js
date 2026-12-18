import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import { connectRedis, disconnectRedis, getRedisStatus } from "./config/redis.js";
import { createRateLimiter } from "./middleware/rateLimit.js";

import authRoutes from "./routes/auth.routes.js";
import studentRoutes from "./routes/student.routes.js";
import teacherRoutes from "./routes/teacher.routes.js";
import courseRoutes from "./routes/course.routes.js";
import enrollmentRoutes from "./routes/enrollment.routes.js";
import attendanceRoutes from "./routes/attendance.routes.js";
import academicRecordRoutes from "./routes/academicRecord.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";
import forumRoutes from "./routes/forum.routes.js";
import profileRoutes from "./routes/profile.routes.js";
import announcementRoutes from "./routes/announcement.routes.js";
import timetableRoutes from "./routes/timetable.routes.js";

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

app.set("trust proxy", 1);
app.use(helmet());
app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
  })
);
if (process.env.NODE_ENV !== "production") {
  app.use(morgan("dev"));
}
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// Lightweight gzip compression for JSON & text responses > 1 KB
app.use((req, res, next) => {
  const acceptEncoding = String(req.headers["accept-encoding"] || "");
  if (!acceptEncoding.includes("gzip")) {
    return next();
  }
  const origJson = res.json.bind(res);
  res.json = (body) => {
    const raw = JSON.stringify(body);
    if (raw.length < 1024) {
      return origJson(body);
    }
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Encoding", "gzip");
    res.setHeader("Vary", "Accept-Encoding");
    const gz = zlib.gzipSync(raw);
    return res.send(gz);
  };
  return next();
});

const authLimiter = createRateLimiter({
  windowMs: 60_000,
  max: Number(process.env.AUTH_RATE_LIMIT_PER_MIN || 30),
  prefix: "rl:auth",
  message: "Too many authentication requests. Please wait a moment and try again.",
});

const apiLimiter = createRateLimiter({
  windowMs: 60_000,
  max: Number(process.env.API_RATE_LIMIT_PER_MIN || 180),
  prefix: "rl:api",
});

app.get("/api/health", (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? "ok" : "degraded",
    database: dbReady ? "connected" : "disconnected",
    redis: getRedisStatus(),
    pid: process.pid,
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);
app.use("/api", apiLimiter);

app.use("/api/auth", authRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/teachers", teacherRoutes);
app.use("/api/courses", courseRoutes);
app.use("/api/enrollments", enrollmentRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/academic-records", academicRecordRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/forum", forumRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/announcements", announcementRoutes);
app.use("/api/timetable", timetableRoutes);

// Serve built React frontend in production with long-lived immutable asset caching
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDistDir = path.resolve(__dirname, "../../frontend/dist");
if (process.env.NODE_ENV === "production" && fs.existsSync(frontendDistDir)) {
  const assetsDir = path.join(frontendDistDir, "assets");
  if (fs.existsSync(assetsDir)) {
    app.use(
      "/assets",
      express.static(assetsDir, {
        maxAge: "365d",
        immutable: true,
      })
    );
  }
  app.use(
    express.static(frontendDistDir, {
      maxAge: "1h",
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(".html")) {
          res.setHeader("Cache-Control", "no-cache");
        }
      },
    })
  );
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(frontendDistDir, "index.html"));
  });
}

app.use((err, _req, res, _next) => {
  console.error("Unhandled Express error:", err);
  res.status(500).json({ error: "Internal server error" });
});

async function startServer() {
  await Promise.all([connectDB(), connectRedis()]);
  const server = app.listen(PORT, () => {
    console.log(
      `CampusFlow Express API (PID ${process.pid}) running on http://localhost:${PORT}`
    );
  });

  const shutdown = async () => {
    await disconnectRedis();
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startServer();
