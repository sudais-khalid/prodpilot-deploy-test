'use strict'

const app = require('express')()
const pino = require('./')()

app.use(pino)

app.get('/', function (req, res) {
  req.log.info('something else')
  res.send('hello world')
})

app.get('/error', function (req, res, next) {
  next(new Error('kaboom'))
})

app.use(function (err, req, res, next) {
  req.log.error(err)
  res.statusCode = 500
  res.end('error')
})

const server = app.listen(process.env.PORT || 3000);
process.on("SIGTERM", () => {
  server.close(() => {
    process.exit(0);
  });
});
