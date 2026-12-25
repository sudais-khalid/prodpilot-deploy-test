import promClient from "prom-client";
import expressRateLimit from "express-rate-limit";
import cors from "cors";
import express from 'express';
import flash from 'connect-flash';
import passport from 'passport';
import path from 'path';
import favicon from 'serve-favicon';
import dexter from 'morgan';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import bodyParser from 'body-parser';
import methodOverride from 'method-override';
import { logger, stream } from './app/util/logger';
import database from './app/config/db';

const db = database(passport);
let app = express();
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

// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'jade');

app.use(favicon(__dirname + '/views/favicon.ico'));

logger.info('Overriding Express logger');
app.use(dexter('combined', {'stream': stream}));
app.set('logger', logger);

app.use(methodOverride('_method', {methods: ['POST', 'GET']}));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({extended: false}));
app.use(cookieParser());
app.use(flash());
app.use(helmet());
if (!promClient.register.getSingleMetric("process_cpu_seconds_total")) {
  promClient.collectDefaultMetrics();
}
app.get("/metrics", async (req, res) => {
  res.set("Content-Type", promClient.register.contentType);
  res.end(await promClient.register.metrics());
});
app.get("/health", (req, res) => res.status(200).json({ status: "ok" }));

app.use(require('express-session')({
  secret: 'wat is this thing?',
  resave: false,
  saveUninitialized: false
}));

app.use(passport.initialize());
app.use(passport.session());
app.use(express.static(path.join(__dirname, '/public/build')));

app.use(function (req, res, next) {
  req.db = db;
  next();
});

require('./app/router/router')(app, passport);

// error handlers

// development error handler
// will print stacktrace
if (app.get('env') === 'development') {
  app.use(function (err, req, res) {
    res.status(err.status || 500);
    res.render('error', {
      message: err.message,
      error: err
    });
  });
}

// production error handler
// no stacktraces leaked to user
app.use(function (err, req, res) {
  res.status(err.status || 500);
  res.render('error', {
    message: err.message,
    error: {}
  });
});
app.use((err, req, res, next) => {
  const status = err.status || 500;
  res.status(status).json({ error: { message: "Request failed", status } });
});

export default app;
