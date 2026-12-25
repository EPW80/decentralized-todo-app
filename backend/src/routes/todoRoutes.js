const express = require("express");
const {
  getTodosByAddress,
  getTodoById,
  verifyTodo,
  getUserStats,
  syncTodoFromBlockchain,
  syncTodosBatchFromBlockchain,
  restoreTodo,
} = require("../controllers/todoController");
const {
  validateAddress,
  verifyJWT,
  ensureOwnership,
} = require("../middleware/auth");
const {
  validateSyncRequest,
  validateBatchSyncRequest,
  validateRestoreRequest,
  validateTodoQuery,
} = require("../middleware/validation");

const rateLimit = require("express-rate-limit");

const router = express.Router();

/**
 * Strict rate limiter for expensive blockchain operations
 */
const strictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 requests per 15 minutes
  message: {
    success: false,
    error: "Too many requests for this operation, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Get todos by address (protected - user can only access their own todos)
// GET /api/todos/:address?includeCompleted=true&includeDeleted=false
router.get(
  "/:address",
  verifyJWT,
  ensureOwnership,
  validateAddress,
  validateTodoQuery,
  getTodosByAddress,
);

// Get user statistics (protected - user can only access their own stats)
// GET /api/todos/:address/stats
router.get(
  "/:address/stats",
  verifyJWT,
  ensureOwnership,
  validateAddress,
  validateTodoQuery,
  getUserStats,
);

// Get specific todo by MongoDB ID (protected + owner verified in controller)
// GET /api/todos/todo/:id
router.get("/todo/:id", verifyJWT, getTodoById);

// Verify todo against blockchain (protected + owner verified, strict rate limit)
// GET /api/todos/verify/:id
router.get("/verify/:id", verifyJWT, strictLimiter, verifyTodo);

// Manually sync a todo from blockchain (protected + owner verified, strict rate limit)
// POST /api/todos/sync
// Body: { chainId, blockchainId }
router.post(
  "/sync",
  verifyJWT,
  strictLimiter,
  validateSyncRequest,
  syncTodoFromBlockchain,
);

// Batch sync todos for the authenticated user from blockchain
// POST /api/todos/sync-batch
// Body: { chainId, blockchainIds? }
router.post(
  "/sync-batch",
  verifyJWT,
  strictLimiter,
  validateBatchSyncRequest,
  syncTodosBatchFromBlockchain,
);

// Restore a deleted todo (protected + owner verified, strict rate limit)
// POST /api/todos/restore
// Body: { id }
router.post(
  "/restore",
  verifyJWT,
  strictLimiter,
  validateRestoreRequest,
  restoreTodo,
);

module.exports = router;
