const express = require('express');
const getRandomAffirmation = require('./random_affirmation');

const app = express();
app.use("/v1", (req, res, next) => app(req, res, next));
app.use(require("pino-http")({ logger: require("pino")() }));
app.set("trust proxy", 1);
app.use(require("express-rate-limit")({ windowMs: 60000, limit: 300 }));
app.use(require("helmet").contentSecurityPolicy({ useDefaults: false, directives: { "default-src": ["'none'"], "frame-ancestors": ["'none'"] } }));
app.use(require("helmet").hsts({ maxAge: 31536000 }));
app.use((req, res, next) => {
  if (req.headers["x-forwarded-proto"] === "http") {
    return res.redirect(301, "https://" + req.headers.host + req.originalUrl);
  }
  next();
});
app.use(require("helmet")({ contentSecurityPolicy: { useDefaults: false, directives: { "default-src": ["'none'"], "frame-ancestors": ["'none'"] } } }));
if (!require("prom-client").register.getSingleMetric("process_cpu_seconds_total")) {
  require("prom-client").collectDefaultMetrics();
}
app.get("/metrics", async (req, res) => {
  res.set("Content-Type", require("prom-client").register.contentType);
  res.end(await require("prom-client").register.metrics());
});
app.get("/health", (req, res) => res.status(200).json({ status: "ok" }));
app.use(require("cors")({ origin: process.env.CORS_ORIGIN }));

let PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
  res.json({affirmation: getRandomAffirmation()});
});
app.use((err, req, res, next) => {
  const status = err.status || 500;
  res.status(status).json({ error: { message: "Request failed", status } });
});

const server = app.listen(PORT, () => console.log(`Server is live at localhost:${PORT}`));
process.on("SIGTERM", () => {
  server.close(() => {
    process.exit(0);
  });
});

module.exports = server;
