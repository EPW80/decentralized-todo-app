const { body, query, validationResult } = require("express-validator");

/**
 * Handle validation errors from express-validator
 */
function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: "Validation failed",
      errors: errors.array(),
    });
  }
  next();
}

/**
 * Validation middleware for sync endpoint
 */
const validateSyncRequest = [
  body("chainId")
    .custom((value) => typeof value === "string" || typeof value === "number")
    .bail()
    .isInt({ min: 1, max: 999999999 })
    .withMessage("chainId must be a valid positive integer")
    .toInt(),
  body("blockchainId")
    .isString()
    .trim()
    .notEmpty()
    .isLength({ min: 1, max: 100 })
    .withMessage("blockchainId must be a string between 1 and 100 characters")
    .matches(/^[1-9][0-9]{0,77}$/)
    .withMessage("blockchainId must contain only numbers"),
  handleValidationErrors,
];

/**
 * Validation middleware for batch sync endpoint
 */
const validateBatchSyncRequest = [
  body("chainId")
    .custom((value) => typeof value === "string" || typeof value === "number")
    .bail()
    .isInt({ min: 1, max: 999999999 })
    .withMessage("chainId must be a valid positive integer")
    .toInt(),
  body("blockchainIds")
    .optional()
    .isArray({ max: 200 })
    .withMessage("blockchainIds must be an array of up to 200 items"),
  body("blockchainIds.*")
    .optional()
    .isString()
    .trim()
    .matches(/^[1-9][0-9]{0,77}$/)
    .withMessage("each blockchainId must contain only numbers"),
  handleValidationErrors,
];

/**
 * Validation middleware for restore endpoint
 */
const validateRestoreRequest = [
  body("id").isMongoId().withMessage("id must be a valid MongoDB ObjectId"),
  handleValidationErrors,
];

/**
 * Validation middleware for query parameters
 */
const validateTodoQuery = [
  query("includeCompleted")
    .optional()
    .isString()
    .isIn(["true", "false"])
    .withMessage("includeCompleted must be a boolean"),
  query("includeDeleted")
    .optional()
    .isString()
    .isIn(["true", "false"])
    .withMessage("includeDeleted must be a boolean"),
  query("chainId")
    .optional()
    .custom((value) => typeof value === "string" || typeof value === "number")
    .bail()
    .isInt({ min: 1, max: 999999999 })
    .withMessage("chainId must be a valid positive integer")
    .toInt(),
  query("search")
    .optional()
    .isString()
    .isLength({ max: 100 })
    .withMessage("search must be at most 100 characters"),
  query("dueStart").optional().isString().isISO8601({ strict: true }),
  query("dueEnd").optional().isString().isISO8601({ strict: true }),
  query("dueFilter")
    .optional()
    .isString()
    .isIn(["all", "overdue", "today", "week"])
    .withMessage("dueFilter must be one of: all, overdue, today, week"),
  query("sort")
    .optional()
    .isString()
    .isIn(["newest", "oldest", "dueDate", "alpha"])
    .withMessage("sort must be one of: newest, oldest, dueDate, alpha"),
  handleValidationErrors,
];

module.exports = {
  validateSyncRequest,
  validateBatchSyncRequest,
  validateRestoreRequest,
  validateTodoQuery,
  handleValidationErrors,
};
