"use strict";

const { Router } = require("express");

const { requireInternalApiKey } = require("../middleware/internalAuth");
const validate = require("../middleware/validate");
const {
  internalPriceQuery,
  internalStockQuery,
  internalDiscountQuery,
  internalCatalogQuery,
} = require("../validators/internalAiValidator");
const internalAiController = require("../controllers/internalAiController");

const router = Router();

router.use(requireInternalApiKey);

router.get(
  "/price",
  validate({ query: internalPriceQuery }),
  internalAiController.getPrice,
);

router.get(
  "/stock",
  validate({ query: internalStockQuery }),
  internalAiController.getStock,
);

router.get(
  "/discount",
  validate({ query: internalDiscountQuery }),
  internalAiController.getDiscount,
);

router.get(
  "/catalog",
  validate({ query: internalCatalogQuery }),
  internalAiController.getCatalog,
);

router.get("/products", internalAiController.getProducts);

router.get("/discount-rules", internalAiController.getDiscountRules);

module.exports = router;
