const express = require("express");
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
const port = process.env.PORT || 3001;

app.get("/", (req, res) => res.type('html').send(html));
app.use((err, req, res, next) => {
  const status = err.status || 500;
  res.status(status).json({ error: { message: "Request failed", status } });
});

const server = app.listen(port, () => console.log(`Example app listening on port ${port}!`));
process.on("SIGTERM", () => {
  server.close(() => {
    process.exit(0);
  });
});

server.keepAliveTimeout = 120 * 1000;
server.headersTimeout = 120 * 1000;

const html = `
<!DOCTYPE html>
<html>
  <head>
    <title>Hello from Render!</title>
    <script src="https://cdn.jsdelivr.net/npm/canvas-confetti@1.5.1/dist/confetti.browser.min.js"></script>
    <script>
      setTimeout(() => {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
          disableForReducedMotion: true
        });
      }, 500);
    </script>
    <style>
      @import url("https://p.typekit.net/p.css?s=1&k=vnd5zic&ht=tk&f=39475.39476.39477.39478.39479.39480.39481.39482&a=18673890&app=typekit&e=css");
      @font-face {
        font-family: "neo-sans";
        src: url("https://use.typekit.net/af/00ac0a/00000000000000003b9b2033/27/l?primer=7cdcb44be4a7db8877ffa5c0007b8dd865b3bbc383831fe2ea177f62257a9191&fvd=n7&v=3") format("woff2"), url("https://use.typekit.net/af/00ac0a/00000000000000003b9b2033/27/d?primer=7cdcb44be4a7db8877ffa5c0007b8dd865b3bbc383831fe2ea177f62257a9191&fvd=n7&v=3") format("woff"), url("https://use.typekit.net/af/00ac0a/00000000000000003b9b2033/27/a?primer=7cdcb44be4a7db8877ffa5c0007b8dd865b3bbc383831fe2ea177f62257a9191&fvd=n7&v=3") format("opentype");
        font-style: normal;
        font-weight: 700;
      }
      html {
        font-family: neo-sans;
        font-weight: 700;
        font-size: calc(62rem / 16);
      }
      body {
        background: white;
      }
      section {
        border-radius: 1em;
        padding: 1em;
        position: absolute;
        top: 50%;
        left: 50%;
        margin-right: -50%;
        transform: translate(-50%, -50%);
      }
    </style>
  </head>
  <body>
    <section>
      Hello from Render!
    </section>
  </body>
</html>
`
