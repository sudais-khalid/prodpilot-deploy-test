import promClient from "prom-client";
import expressRateLimit from "express-rate-limit";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";

import api from "./api/index.js";

import * as middlewares from "./middlewares.js";

const app = express();
app.set("trust proxy", 1);
app.use(expressRateLimit({ windowMs: 60000, limit: 300 }));
app.use(helmet.contentSecurityPolicy({ useDefaults: false, directives: { "default-src": ["'none'"], "frame-ancestors": ["'none'"] } }));
app.use(helmet.hsts({ maxAge: 31536000 }));
app.use((req, res, next) => {
  if (req.headers["x-forwarded-proto"] === "http") {
    return res.redirect(301, "https://" + req.headers.host + req.originalUrl);
  }
  next();
});

app.use(morgan("dev"));
app.use(helmet());
if (!promClient.register.getSingleMetric("process_cpu_seconds_total")) {
  promClient.collectDefaultMetrics();
}
app.get("/metrics", async (req, res) => {
  res.set("Content-Type", promClient.register.contentType);
  res.end(await promClient.register.metrics());
});
app.get("/health", (req, res) => res.status(200).json({ status: "ok" }));
app.use(cors({ origin: process.env.CORS_ORIGIN }));
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    message: "🦄🌈✨👋🌎🌍🌏✨🌈🦄",
  });
});

app.use("/api/v1", api);

app.use(middlewares.notFound);
app.use(middlewares.errorHandler);

export default app;
