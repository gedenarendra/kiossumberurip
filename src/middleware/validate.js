
'use strict';

function validate(schemas) {
  return (req, res, next) => {
    const details = [];

    for (const part of ['params', 'query', 'body']) {
      const schema = schemas[part];

      if (!schema) continue;

      const { value, error } = schema.validate(req[part], {
        abortEarly: false,
        stripUnknown: true,
        convert: true,
      });

      if (error) {
        details.push(
          ...error.details.map((d) => ({
            field: d.path.join('.'),
            message: d.message,
          }))
        );
      } else if (part === 'query') {
        // Express 5: req.query read-only (getter).
        req.validatedQuery = value;
      } else {
        req[part] = value;
      }
    }

    if (details.length > 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Data yang dikirim tidak valid',
          details,
        },
      });
    }

    next();
  };
}

module.exports = validate;
