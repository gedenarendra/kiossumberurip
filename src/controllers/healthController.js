const { checkConnection } = require('../config/database');

async function health(req, res) {
  try {
    const dbOk = await checkConnection();
    res.status(200).json({
      status: 'success',
      message: 'API is healthy',
      data: {
        api: 'ok',
        database: dbOk ? 'connected' : 'disconnected',
      },
    });
  } catch (err) {
    res.status(200).json({
      status: 'success',
      message: 'API is healthy',
      data: {
        api: 'ok',
        database: 'disconnected',
        error: err.message,
      },
    });
  }
}

module.exports = { health };
