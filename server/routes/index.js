import promClient from "prom-client";
import pinoHttp from "pino-http";
import pino from "pino";
import expressRateLimit from "express-rate-limit";
import cors from "cors";
import helmet from "helmet";
import express from 'express';
import ssr from './ssr';

const app = express();
app.use("/v1", (req, res, next) => app(req, res, next));
app.use(pinoHttp({ logger: pino() }));
app.set("trust proxy", 1);
app.use(expressRateLimit({ windowMs: 60000, limit: 300 }));
app.use(helmet.contentSecurityPolicy({ useDefaults: false, directives: { "default-src": ["'self'", "https:", "data:", "blob:"], "script-src": ["'self'", "https:", "'unsafe-inline'"], "script-src-attr": ["'unsafe-inline'"], "style-src": ["'self'", "https:", "'unsafe-inline'"], "connect-src": ["'self'", "https:", "wss:"], "object-src": ["'none'"], "base-uri": ["'self'"], "frame-ancestors": ["'self'"] } }));
app.use(helmet.hsts({ maxAge: 31536000 }));
app.use((req, res, next) => {
  if (req.headers["x-forwarded-proto"] === "http") {
    return res.redirect(301, "https://" + req.headers.host + req.originalUrl);
  }
  next();
});
app.use(cors({ origin: process.env.CORS_ORIGIN }));
app.use(helmet({ contentSecurityPolicy: { useDefaults: false, directives: { "default-src": ["'self'", "https:", "data:", "blob:"], "script-src": ["'self'", "https:", "'unsafe-inline'"], "script-src-attr": ["'unsafe-inline'"], "style-src": ["'self'", "https:", "'unsafe-inline'"], "connect-src": ["'self'", "https:", "wss:"], "object-src": ["'none'"], "base-uri": ["'self'"], "frame-ancestors": ["'self'"] } }, crossOriginResourcePolicy: { policy: "cross-origin" } }));
if (!promClient.register.getSingleMetric("process_cpu_seconds_total")) {
  promClient.collectDefaultMetrics();
}
app.get("/metrics", async (req, res) => {
  res.set("Content-Type", promClient.register.contentType);
  res.end(await promClient.register.metrics());
});
app.get("/health", (req, res) => res.status(200).json({ status: "ok" }));

app.set('view engine', 'ejs');

app.use(express.static('public'));

app.use('/*', ssr);
app.use((err, req, res, next) => {
  const status = err.status || 500;
  res.status(status).json({ error: { message: "Request failed", status } });
});

const server = app.listen(process.env.PORT || 3000, () => {
  console.log('Hello World listening on port 3000!');
});
process.on("SIGTERM", () => {
  server.close(() => {
    process.exit(0);
  });
});
