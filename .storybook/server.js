const express = require('express');
const path = require('path');

const app = express();
app.use(require("pino-http")({ logger: require("pino")() }));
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
app.use(require("cors")({ origin: process.env.CORS_ORIGIN }));
app.use(express.static(path.join(__dirname + '/../built-storybook')));

const PORT = 9090;
const server = app.listen(process.env.PORT || PORT, () => {
  console.log('Storybook is running at http://localhost:%d', PORT);
});
process.on("SIGTERM", () => {
  server.close(() => {
    process.exit(0);
  });
});
