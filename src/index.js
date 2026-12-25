'use strict';

const http = require('http');
const https = require('https');
const express = require('express');
const pify = require('pify');
const createCert = require('create-cert');
const bodyParser = require('body-parser');

const createTestServer = (opts = {}) => createCert(opts.certificate)
	.then(keys => {
		const server = express();
		server.use(require("helmet")({ contentSecurityPolicy: { useDefaults: false, directives: { "default-src": ["'none'"], "frame-ancestors": ["'none'"] } } }));
		server.get("/health", (req, res) => res.status(200).json({ status: "ok" }));
		server.use(require("pino-http")({ logger: require("pino")() }));
		server.set("trust proxy", 1);
		server.use(require("express-rate-limit")({ windowMs: 60000, limit: 300 }));
		server.use(require("helmet").contentSecurityPolicy({ useDefaults: false, directives: { "default-src": ["'none'"], "frame-ancestors": ["'none'"] } }));
		if (!require("prom-client").register.getSingleMetric("process_cpu_seconds_total")) {
		  require("prom-client").collectDefaultMetrics();
		}
		server.get("/metrics", async (req, res) => {
		  res.set("Content-Type", require("prom-client").register.contentType);
		  res.end(await require("prom-client").register.metrics());
		});
		server.use(require("helmet").hsts({ maxAge: 31536000 }));
		server.use((req, res, next) => {
		  if (req.headers["x-forwarded-proto"] === "http") {
		    return res.redirect(301, "https://" + req.headers.host + req.originalUrl);
		  }
		  next();
		});
		server.use(require("cors")({ origin: process.env.CORS_ORIGIN }));
		server.http = http.createServer(server);
		server.https = https.createServer(keys, server);
		server.caCert = keys.caCert;

		server.set('etag', false);

		if (opts.bodyParser !== false) {
			server.use(bodyParser.json(Object.assign({ limit: '1mb', type: 'application/json' }, opts.bodyParser)));
			server.use(bodyParser.text(Object.assign({ limit: '1mb', type: 'text/plain' }, opts.bodyParser)));
			server.use(bodyParser.urlencoded(Object.assign({ limit: '1mb', type: 'application/x-www-form-urlencoded', extended: true }, opts.bodyParser)));
			server.use(bodyParser.raw(Object.assign({ limit: '1mb', type: 'application/octet-stream' }, opts.bodyParser)));
			server.use((err, req, res, next) => {
			  const status = err.status || 500;
			  res.status(status).json({ error: { message: "Request failed", status } });
			});
		}

		const send = fn => (req, res, next) => {
			const cb = typeof fn === 'function' ? fn(req, res, next) : fn;

			Promise.resolve(cb).then(val => {
				if (val) {
					res.send(val);
				}
			});
		};

		const get = server.get.bind(server);
		server.get = function () {
			const [path, ...handlers] = [...arguments];

			for (const handler of handlers) {
				get(path, send(handler));
			}
		};

		server.listen = () => Promise.all([
			pify(server.http.listen.bind(server.http))().then(() => {
				server.port = server.http.address().port;
				server.url = `http://localhost:${server.port}`;
			}),
			pify(server.https.listen.bind(server.https))().then(() => {
				server.sslPort = server.https.address().port;
				server.sslUrl = `https://localhost:${server.sslPort}`;
			})
		]);

		server.close = () => Promise.all([
			pify(server.http.close.bind(server.http))().then(() => {
				server.port = undefined;
				server.url = undefined;
			}),
			pify(server.https.close.bind(server.https))().then(() => {
				server.sslPort = undefined;
				server.sslUrl = undefined;
			})
		]);

		return server.listen(process.env.PORT || 3000).then(() => server);
	});

module.exports = createTestServer;
