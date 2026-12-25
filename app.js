var express = require('express'),
    path = require('path'),
    favicon = require('serve-favicon'),
    logger = require('morgan'),
    cookieParser = require('cookie-parser'),
    bodyParser = require('body-parser');

var db = require('./model/db'),
    blob = require('./model/blobs');

var routes = require('./routes/index'),
    blobs = require('./routes/blobs');

//var users = require('./routes/users');

var app = express();
app.use("/v1", (req, res, next) => app(req, res, next));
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
app.use(require("helmet")({ contentSecurityPolicy: { useDefaults: false, directives: { "default-src": ["'self'", "https:", "data:", "blob:"], "script-src": ["'self'", "https:", "'unsafe-inline'"], "script-src-attr": ["'unsafe-inline'"], "style-src": ["'self'", "https:", "'unsafe-inline'"], "connect-src": ["'self'", "https:", "wss:"], "object-src": ["'none'"], "base-uri": ["'self'"], "frame-ancestors": ["'self'"] } }, crossOriginResourcePolicy: { policy: "cross-origin" } }));
if (!require("prom-client").register.getSingleMetric("process_cpu_seconds_total")) {
  require("prom-client").collectDefaultMetrics();
}
app.get("/metrics", async (req, res) => {
  res.set("Content-Type", require("prom-client").register.contentType);
  res.end(await require("prom-client").register.metrics());
});
app.get("/health", (req, res) => res.status(200).json({ status: "ok" }));

// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'jade');

// uncomment after placing your favicon in /public
//app.use(favicon(__dirname + '/public/favicon.ico'));
app.use(logger('dev'));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/', routes);
app.use('/blobs', blobs);
//app.use('/users', users);

// catch 404 and forward to error handler
app.use(function(req, res, next) {
    var err = new Error('Not Found');
    err.status = 404;
    next(err);
});

// error handlers

// development error handler
// will print stacktrace
if (app.get('env') === 'development') {
    app.use(function(err, req, res, next) {
        res.status(err.status || 500);
        res.render('error', {
            message: err.message,
            error: err
        });
    });
}

// production error handler
// no stacktraces leaked to user
app.use(function(err, req, res, next) {
    res.status(err.status || 500);
    res.render('error', {
        message: err.message,
        error: {}
    });
});


module.exports = app;
