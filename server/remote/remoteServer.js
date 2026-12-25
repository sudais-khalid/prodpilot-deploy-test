//---------------------------------------------------------------------
//  Remote server(virtual host)
//---------------------------------------------------------------------
const path = require('path')
const chalk = require('chalk')
const logger = require('morgan')
const express = require('express')
const cookieParser = require('cookie-parser')
const bodyParser = require('body-parser')
const jsonServer = require('json-server')
// Returns an Express server
const app = express()
app.use("/api/v1", (req, res, next) => {
  req.url = "/api" + req.url;
  app(req, res, next);
});
app.set("trust proxy", 1);
app.use(require("express-rate-limit")({ windowMs: 60000, limit: 300 }));
app.use(require("helmet").contentSecurityPolicy({ useDefaults: false, directives: { "default-src": ["'self'", "https:", "data:", "blob:"], "script-src": ["'self'", "https:", "'unsafe-inline'"], "script-src-attr": ["'unsafe-inline'"], "style-src": ["'self'", "https:", "'unsafe-inline'"], "connect-src": ["'self'", "https:", "wss:"], "object-src": ["'none'"], "base-uri": ["'self'"], "frame-ancestors": ["'self'"] } }));
app.use(require("helmet").hsts({ maxAge: 31536000 }));
app.use((req, res, next) => {
  if (req.headers["x-forwarded-proto"] === "http") {
    return res.redirect(301, "https://" + req.headers.host + req.originalUrl);
  }
  next();
});
app.use(require("helmet")({ contentSecurityPolicy: { useDefaults: false, directives: { "default-src": ["'self'", "https:", "data:", "blob:"], "script-src": ["'self'", "https:", "'unsafe-inline'"], "script-src-attr": ["'unsafe-inline'"], "style-src": ["'self'", "https:", "'unsafe-inline'"], "connect-src": ["'self'", "https:", "wss:"], "object-src": ["'none'"], "base-uri": ["'self'"], "frame-ancestors": ["'self'"] } }, crossOriginResourcePolicy: { policy: "cross-origin" } }));
if (!require("prom-client").register.getSingleMetric("process_cpu_seconds_total")) {
  require("prom-client").collectDefaultMetrics();
}
app.get("/metrics", async (req, res) => {
  res.set("Content-Type", require("prom-client").register.contentType);
  res.end(await require("prom-client").register.metrics());
});
app.get("/health", (req, res) => res.status(200).json({ status: "ok" }));
app.use(require("cors")({ origin: process.env.CORS_ORIGIN }));

app.set('port', (process.env.PORT || 5001))

// express middleware
app.use(logger('dev'))
app.use(bodyParser.json())
app.use(bodyParser.urlencoded({ extended: false }))
app.use(cookieParser())

// Set default middlewares (logger, static, cors and no-cache)
app.use(jsonServer.defaults())
app.use('/api', jsonServer.router(path.join(__dirname, './api/db.json')))
app.use((err, req, res, next) => {
  const status = err.status || 500;
  res.status(status).json({ error: { message: "Request failed", status } });
});

// start server
const server = app.listen(app.get('port'), () => {
  /* eslint-disable no-console */
  console.log(chalk.cyan(`The remote server is running at http://localhost:${app.get('port')}`))
  if (process.send) {
    process.send('online')
  }
});
process.on("SIGTERM", () => {
  server.close(() => {
    process.exit(0);
  });
});
