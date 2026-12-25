const express = require("express");
const rateLimit = require("express-rate-limit");
const { body } = require("express-validator");
const { verifyJWT } = require("../middleware/auth");
const { handleValidationErrors } = require("../middleware/validation");
const { pinDescription } = require("../services/ipfsService");

const router = express.Router();

const pinLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: {
    success: false,
    error: "Too many IPFS pin requests, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const validatePinRequest = [
  body("description")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("Description is required")
    .isLength({ max: 500 })
    .withMessage("Description must be 500 characters or less"),
  handleValidationErrors,
];

/**
 * POST /api/ipfs/pin
 * Pin a task description JSON envelope to IPFS via Pinata (JWT protected)
 */
router.post(
  "/pin",
  verifyJWT,
  pinLimiter,
  validatePinRequest,
  async (req, res, next) => {
    try {
      const ipfsUri = await pinDescription(req.body.description);
      res.json({
        success: true,
        data: { ipfsUri },
      });
    } catch (error) {
      next(error);
    }
  },
);

module.exports = router;
