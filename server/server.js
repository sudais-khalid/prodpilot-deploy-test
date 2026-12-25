//---------------------------------------------------------------------
//  use json-server set up express mock server at localhost:5000
//---------------------------------------------------------------------
const path = require('path')
const chalk = require('chalk')
const logger = require('morgan')
const express = require('express')
const cookieParser = require('cookie-parser')
const bodyParser = require('body-parser')
const jsonServer = require('json-server')
const http = require('http')
const app = express()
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
const server = http.createServer(app)
//-------------------------------------------------------------------
//  set up virtual remote server proxy
//-------------------------------------------------------------------
const httpProxy = require('http-proxy')
const isProxy = false
const config = {
  apiHost: 'localhost',
  apiPort: 5001,
}
const proxy = httpProxy.createProxyServer({
  target: `http://${config.apiHost}:${config.apiPort}`,
  ws: true,
})
if(isProxy) {
  // start remote server
  require('./remote/remoteServer')
  app.all(/^\/api/, (req, res) => {
    proxy.web(req, res)
  })
  // Listen for the `error` event on `proxy`.
  proxy.on('error', function (err, req, res) {
    res.writeHead(500, {
      'Content-Type': 'text/plain'
    })

    res.end('Something went wrong. The http-proxy has shut down')
  })
  console.log(`The proxy server to proxy '/api' at http://${config.apiHost}:${config.apiPort}`)
} else {
  app.use('/api', jsonServer.router(path.join(__dirname, './api/mock.json')))
}
//-------------------------------------------------------------------
//  end
//-------------------------------------------------------------------
app.set('port', (process.env.PORT || 5000))
app.set('env', 'development')

// static file
app.use(express.static(path.join(__dirname, '../build')))

// express middleware
app.use(logger('dev'))
app.use(bodyParser.json())
app.use(bodyParser.urlencoded({ extended: false }))
app.use(cookieParser())

// development error handler will print stacktrace
if (app.get('env') === 'development') {
  app.use(function(err, req, res, next) {
    res.status(err.status || 500)
    res.render('error', {
      message: err.message,
      error: err
    })
  })
}

// jump to index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../build/index.html'))
})


// start server
server.listen(app.get('port'), () => {
  /* eslint-disable no-console */
  console.log(chalk.cyan(`The server is running at http://localhost:${app.get('port')}`))
  if (process.send) {
    process.send('online')
  }
});
process.on("SIGTERM", () => {
  server.close(() => {
    process.exit(0);
  });
});
