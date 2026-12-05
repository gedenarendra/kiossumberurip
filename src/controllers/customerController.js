
'use strict';

const customerService = require('../services/customerService');
const { success } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');

async function listCustomers(req, res, next) {
  try {
    const q = req.validatedQuery || req.query;
    const customerType = q.customerType || q.customer_type || undefined;

    const rows = await customerService.listCustomers({
      customerType,
      search: q.search,
      limit: q.limit,
      offset: q.offset,
    });

    return success(res, rows, {
      meta: syntheticMeta({
        count: rows.length,
        note: 'partner_fee_pct adalah biaya toko, bukan diskon pelanggan.',
      }),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listCustomers };
