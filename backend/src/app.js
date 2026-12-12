'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');

const env = require('./config/env');
const routes = require('./routes');
const internalAiRoutes = require('./routes/internalAi.routes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Keamanan dasar.
app.use(helmet());
app.use(express.json({ limit: '1mb' }));

// CORS whitelist.
const corsOptions = {
  origin(origin, callback) {
    // Izinkan request tanpa origin, seperti Postman dan curl.
    if (!origin || env.CORS_ORIGINS.includes(origin)) {
      return callback(null, true);
    }

    return callback(
      new Error(`Origin tidak diizinkan: ${origin}`)
    );
  },
};

app.use(cors(corsOptions));

// Logging request.
// Morgan tidak mencatat body request.
app.use(
  morgan(
    env.NODE_ENV === 'production' ? 'combined' : 'dev'
  )
);

// Semua route menggunakan prefix /api/v1.
app.use('/api/v1', routes);

// Internal Data API untuk AI Service (AE -> FS).
app.use('/internal/ai', internalAiRoutes);

// Middleware 404 dan error handler harus berada di bagian akhir.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
