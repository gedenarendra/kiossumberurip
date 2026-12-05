
'use strict';

const app = require('./app');
const env = require('./config/env');

const server = app.listen(env.PORT, () => {
  console.log(
    `API berjalan di http://localhost:${env.PORT} (mode: ${env.NODE_ENV})`
  );

  console.log(
    `Health check: http://localhost:${env.PORT}/api/v1/health`
  );
});

// Graceful shutdown.
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    console.log(`\n${sig} diterima, mematikan server...`);

    server.close(() => {
      process.exit(0);
    });
  });
}
