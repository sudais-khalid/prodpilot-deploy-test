/**
 * REQUIRE for Middlewares & Helpers
 */
const express = require('express');
const server = express();
server.use("/api/v1", (req, res, next) => {
  req.url = "/api" + req.url;
  server(req, res, next);
});
server.set("trust proxy", 1);
server.use(require("express-rate-limit")({ windowMs: 60000, limit: 300 }));
server.use(require("helmet").contentSecurityPolicy({ useDefaults: false, directives: { "default-src": ["'self'", "https:", "data:", "blob:"], "script-src": ["'self'", "https:", "'unsafe-inline'"], "script-src-attr": ["'unsafe-inline'"], "style-src": ["'self'", "https:", "'unsafe-inline'"], "connect-src": ["'self'", "https:", "wss:"], "object-src": ["'none'"], "base-uri": ["'self'"], "frame-ancestors": ["'self'"] } }));
server.use(require("helmet").hsts({ maxAge: 31536000 }));
server.use((req, res, next) => {
  if (req.headers["x-forwarded-proto"] === "http") {
    return res.redirect(301, "https://" + req.headers.host + req.originalUrl);
  }
  next();
});
server.use(require("cors")({ origin: process.env.CORS_ORIGIN }));
const app = require('./next/getNextApp');
const handle = app.getRequestHandler();
const path = require('path');
const compression = require('compression');
const helmet = require('helmet');
const envConfig = require('../config/env-config');
const { logger } = require('../helpers/logger');
const cookieParser = require('cookie-parser');

const api_pokemon = require('./api/pokemon');

const route_pokemons = require('./routes/pokemons');
const route_search = require('./routes/search');

/**
 * Necessary headers & middlewares
 */
server.use(helmet());
server.get("/health", (req, res) => res.status(200).json({ status: "ok" }));
server.use(compression());
server.use(cookieParser());

/**
 * DEFINE CACHE
 * serve static file with cache, for locales file: 1d, others are 30d
 */
const staticPath = path.join(__dirname, '../../public/static');
server.use(
  '/static',
  express.static(staticPath, {
    maxAge: '30d',
    immutable: true
  })
);

/** DEFINE API
 * serve APIs
 */
server.use('/api', api_pokemon);

/** DEFINE ROUTES
 * serve web server routes
 */
server.use('/pokemons', route_pokemons);
server.use('/search', route_search);

// handle 404
server.get('*', (req, res) => {
  return handle(req, res);
});
server.use((err, req, res, next) => {
  const status = err.status || 500;
  res.status(status).json({ error: { message: "Request failed", status } });
});

const httpServer = server.listen(process.env.PORT || envConfig.app.port, err => {
  if (err) throw err;
  logger.log('info', `Web Server listening on port ${envConfig.app.port}`);
});
process.on("SIGTERM", () => {
  httpServer.close(() => {
    process.exit(0);
  });
});
