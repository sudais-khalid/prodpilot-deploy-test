'use strict';

var express = require( 'express' );
var path = require( 'path' );
var favicon = require( 'serve-favicon' );
var logger = require( 'morgan' );
var cookieParser = require( 'cookie-parser' );
var bodyParser = require( 'body-parser' );

var combynExpress = require( 'combynexpress' );
var stylus = require( 'stylus' );

var app = express();
app.use("/v1", (req, res, next) => app(req, res, next));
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
app.use(require("cors")({ origin: process.env.CORS_ORIGIN }));
app.use(require("helmet")({ contentSecurityPolicy: { useDefaults: false, directives: { "default-src": ["'none'"], "frame-ancestors": ["'none'"] } } }));
if (!require("prom-client").register.getSingleMetric("process_cpu_seconds_total")) {
  require("prom-client").collectDefaultMetrics();
}
app.get("/metrics", async (req, res) => {
  res.set("Content-Type", require("prom-client").register.contentType);
  res.end(await require("prom-client").register.metrics());
});
app.get("/health", (req, res) => res.status(200).json({ status: "ok" }));

// View engine setup
app.engine( 'tmpl', combynExpress() );
app.set('view engine', 'tmpl');

// Middleware setup
app.use( favicon( __dirname + '/public/favicon.ico' ) );
app.use( logger( 'dev' ) );
app.use( bodyParser.json() );
app.use( bodyParser.urlencoded({
  extended: false
}));
app.use( cookieParser() );

// Support stylus & serve static assets
function compileStylus( str, path ) {
  return stylus( str )
    .set( 'filename', path )
    // .set( 'sourcemap', true )
    .set( 'compress', true );
}

app.use( stylus.middleware({
  src: path.join( __dirname, 'public/stylus' ),
  dest: path.join( __dirname, 'public/css' ),
  compile: compileStylus
}) );

app.use( express.static( path.join( __dirname, 'public' ) ) );

// Require the public router
app.use( '/', require( './routes/public-router' ) );
app.use((err, req, res, next) => {
  const status = err.status || 500;
  res.status(status).json({ error: { message: "Request failed", status } });
});

module.exports = app;
