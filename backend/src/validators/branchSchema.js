'use strict';

const Joi = require('joi');
const { normalizeBranchId } = require('../utils/branchCompat');

const branchIdInvalidMessage =
  'branchId harus BR01, BR02, BR03 atau 1, 2, 3';

function normalizeBranchJoi(value, helpers) {
  const normalized = normalizeBranchId(value);
  if (!normalized) {
    return helpers.error('any.invalid');
  }
  return normalized;
}

const branchIdInput = Joi.alternatives()
  .try(Joi.string().trim(), Joi.number().integer())
  .custom(normalizeBranchJoi)
  .messages({ 'any.invalid': branchIdInvalidMessage });

const branchIdOptional = branchIdInput.optional();
const branchIdRequired = branchIdInput.required();

module.exports = {
  branchIdInput,
  branchIdOptional,
  branchIdRequired,
};
