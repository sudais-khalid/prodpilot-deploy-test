import promClient from "prom-client";
import pinoHttp from "pino-http";
import pino from "pino";
import expressRateLimit from "express-rate-limit";
import cors from "cors";
import helmet from "helmet";
import express from "express";

const app = express();
app.use("/api/v1", (req, res, next) => {
  req.url = "/api" + req.url;
  app(req, res, next);
});
app.use(pinoHttp({ logger: pino() }));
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
app.use(cors({ origin: process.env.CORS_ORIGIN }));
app.use(helmet({ contentSecurityPolicy: { useDefaults: false, directives: { "default-src": ["'none'"], "frame-ancestors": ["'none'"] } } }));
if (!promClient.register.getSingleMetric("process_cpu_seconds_total")) {
  promClient.collectDefaultMetrics();
}
app.get("/metrics", async (req, res) => {
  res.set("Content-Type", promClient.register.contentType);
  res.end(await promClient.register.metrics());
});
app.get("/health", (req, res) => res.status(200).json({ status: "ok" }));

app
  .use("/api", require("./middleware/api").default)
  .use(require("./middleware/view").default)
;
app.use((err, req, res, next) => {
  const status = err.status || 500;
  res.status(status).json({ error: { message: "Request failed", status } });
});

export default app;
