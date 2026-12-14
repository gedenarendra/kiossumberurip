"use strict";

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const morgan = require("morgan");

const env = require("./config/env");
const routes = require("./routes");
const notFound = require("./middleware/notFound");
const errorHandler = require("./middleware/errorHandler");

const app = express();
app.set("trust proxy", 1);

// Keamanan dasar.
app.use(helmet());
app.use(express.json({ limit: "1mb" }));

// CORS whitelist dengan dukungan kredensial cookie & header bisnis.
const corsOptions = {
  origin(origin, callback) {
    // Izinkan request tanpa origin, seperti Postman dan curl.
    if (!origin || env.CORS_ORIGINS.includes(origin)) {
      return callback(null, true);
    }

    const err = new Error(`Origin tidak diizinkan: ${origin}`);
    err.status = 403;
    err.code = "CORS_NOT_ALLOWED";
    return callback(err);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Branch-Id", "Idempotency-Key"],
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));

// Logging request.
// Morgan tidak mencatat body request.
app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));

// Semua route menggunakan prefix /api/v1.
app.use("/api/v1", routes);

// Middleware 404 dan error handler harus berada di bagian akhir.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
