'use strict';

function success(res, data, { status = 200, meta } = {}) {
  const body = {
    success: true,
    data,
  };

  if (meta !== undefined) {
    body.meta = meta;
  }

  return res.status(status).json(body);
}

function error(
  res,
  {
    status = 500,
    code = 'INTERNAL_ERROR',
    message,
    details,
  } = {}
) {
  const err = { code, message };

  if (details !== undefined) {
    err.details = details;
  }

  return res.status(status).json({
    success: false,
    error: err,
  });
}

module.exports = { success, error };
