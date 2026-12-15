"use strict";

const internalAiService = require("../services/internalAiService");
const { normalizeBranchId } = require("../utils/branchCompat");

function parseAllowedBranchesHeader(rawHeader) {
  if (!rawHeader || typeof rawHeader !== "string") return [];
  return rawHeader
    .split(",")
    .map((token) => normalizeBranchId(token.trim()))
    .filter(Boolean);
}

async function getPrice(req, res, next) {
  try {
    const q = req.validatedQuery || req.query;
    const data = await internalAiService.getProductPrice(q.product_id);
    return res.status(200).json(data);
  } catch (error) {
    return next(error);
  }
}

async function getStock(req, res, next) {
  try {
    const q = req.validatedQuery || req.query;
    const allowedHeader = req.get("x-allowed-branches");
    const allowedBranches = parseAllowedBranchesHeader(allowedHeader);

    if (allowedBranches.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message:
            "Header X-Allowed-Branches wajib diisi dan berisi kode cabang yang valid.",
        },
      });
    }

    if (!allowedBranches.includes(q.branch_id)) {
      return res.status(403).json({
        success: false,
        error: {
          code: "BRANCH_NOT_ALLOWED",
          message: "Cabang tidak termasuk dalam hak akses pengguna",
        },
      });
    }

    const data = await internalAiService.getProductStock({
      productId: q.product_id,
      branchId: q.branch_id,
    });
    return res.status(200).json(data);
  } catch (error) {
    return next(error);
  }
}

async function getDiscount(req, res, next) {
  try {
    const q = req.validatedQuery || req.query;
    const data = await internalAiService.getProductDiscount({
      productId: q.product_id,
      customerType: q.customer_type,
    });
    return res.status(200).json(data);
  } catch (error) {
    return next(error);
  }
}

async function getCatalog(req, res, next) {
  try {
    const q = req.validatedQuery || req.query;
    const data = await internalAiService.getCatalogUpdates({
      updatedSince: q.updated_since || null,
    });
    return res.status(200).json(data);
  } catch (error) {
    return next(error);
  }
}

async function getProducts(_req, res, next) {
  try {
    const data = await internalAiService.listProductNames();
    return res.status(200).json(data);
  } catch (error) {
    return next(error);
  }
}

async function getDiscountRules(_req, res, next) {
  try {
    const data = await internalAiService.getDiscountRulesList();
    return res.status(200).json(data);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getPrice,
  getStock,
  getDiscount,
  getCatalog,
  getProducts,
  getDiscountRules,
};
