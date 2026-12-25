const express = require("express");
const logger = require("../utils/logger");
const {
  verifyWalletSignature,
  generateToken,
  validateAddress,
} = require("../middleware/auth");
const { issueNonce } = require("../services/nonceStore");
const router = express.Router();

/**
 * POST /api/auth/login
 * Authenticate user with wallet signature and return JWT token
 *
 * Request body:
 * {
 *   "address": "0x...",
 *   "signature": "0x...",
 *   "message": "Login message with nonce"
 * }
 *
 * Response:
 * {
 *   "success": true,
 *   "token": "jwt-token",
 *   "address": "0x..."
 * }
 */
router.post("/login", verifyWalletSignature, (req, res) => {
  try {
    const { userAddress } = req;
    const token = generateToken(userAddress);

    res.json({
      success: true,
      token,
      address: userAddress,
    });
  } catch (error) {
    logger.error("Login error:", { error: error.message, stack: error.stack });
    res.status(500).json({
      success: false,
      error: "Failed to generate authentication token",
    });
  }
});

/**
 * GET /api/auth/nonce/:address
 * Get a single-use, expiring nonce for the user to sign
 */
router.get("/nonce/:address", validateAddress, (req, res) => {
  const { address } = req.params;
  res.set("Cache-Control", "no-store");
  const { nonce, timestamp, message } = issueNonce(address);

  res.json({
    success: true,
    message,
    nonce,
    timestamp,
  });
});

module.exports = router;
