'use strict';

const Joi = require('joi');
const { branchIdInput } = require('./branchSchema');

const loginSchema = Joi.object({
  username: Joi.string()
    .alphanum()
    .min(3)
    .max(50)
    .required()
    .messages({
      'any.required': 'username wajib diisi',
      'string.empty': 'username tidak boleh kosong',
      'string.min': 'username minimal 3 karakter',
    }),

  password: Joi.string()
    .min(8)
    .max(128)
    .required()
    .messages({
      'any.required': 'password wajib diisi',
      'string.min': 'password minimal 8 karakter',
    }),
});

/** API Contract: branchId (camelCase). branch_id diterima sebagai alias. */
const activeBranchSchema = Joi.object({
  branchId: branchIdInput.optional(),
  branch_id: branchIdInput.optional(),
})
  .or('branchId', 'branch_id')
  .custom((value) => ({
    branchId: value.branchId || value.branch_id,
  }))
  .messages({
    'object.missing': 'branchId wajib diisi',
  });

module.exports = { loginSchema, activeBranchSchema };
