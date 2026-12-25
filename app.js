// Bring in our dependencies
const app = require('express')();
const routes = require('./routes');
const PORT = process.env.PORT || 3000;

//  Connect all our routes to our application
app.use('/', routes);

// Turn on that server!
const server = app.listen(PORT, () => {
  console.log(`App listening on port ${PORT}`);
});
process.on("SIGTERM", () => {
  server.close(() => {
    process.exit(0);
  });
});
