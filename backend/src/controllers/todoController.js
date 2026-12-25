const upsertTaskFromChain = require("../services/taskCache");
const Todo = require("../models/Todo");
const blockchainService = require("../services/blockchainService");
const ownerTasks = require("../services/ownerTasks");
const { isIpfsCid } = require("../services/ipfsService");

const isOwner = (ownerAddress, userAddress) =>
  Boolean(
    ownerAddress &&
    userAddress &&
    ownerAddress.toLowerCase() === userAddress.toLowerCase(),
  );

/**
 * Get all todos for a specific address with advanced filtering and sorting
 * GET /api/todos/:address
 * Query params:
 *   - includeCompleted: boolean (default: true)
 *   - includeDeleted: boolean (default: false)
 *   - chainId: number (optional)
 *   - search: string (searches in description)
 *   - dueFilter: 'overdue' | 'today' | 'week' | 'all'
 *   - sort: 'newest' | 'oldest' | 'dueDate' | 'alpha'
 */
const getTodosByAddress = async (req, res, next) => {
  try {
    const { address } = req.params;
    const {
      includeCompleted,
      includeDeleted,
      chainId,
      search,
      dueFilter,
      sort,
    } = req.query;

    const parsedChainId =
      chainId !== undefined && chainId !== "" ? Number(chainId) : undefined;

    let todos;

    // If advanced filters are used, use the filtered query method
    if (search || dueFilter || sort || parsedChainId !== undefined) {
      const filters = {
        includeCompleted: includeCompleted !== "false",
        includeDeleted: includeDeleted === "true",
        chainId: parsedChainId,
        search,
        dueFilter,
        dueStart: req.query.dueStart,
        dueEnd: req.query.dueEnd,
        sort,
      };
      todos = await Todo.findByOwnerWithFilters(address, filters);
    } else {
      // Use original method for backward compatibility
      todos = await Todo.findByOwner(
        address,
        includeCompleted !== "false",
        includeDeleted === "true",
      );
    }

    res.json({
      success: true,
      count: todos.length,
      data: todos,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get a specific todo by ID
 * GET /api/todos/todo/:id
 */
const getTodoById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const todo = await Todo.findById(id);

    if (!todo) {
      return res.status(404).json({
        success: false,
        error: "Todo not found",
      });
    }

    if (!isOwner(todo.owner, req.userAddress)) {
      return res.status(403).json({
        success: false,
        error: "Access denied: You can only access your own resources",
      });
    }

    res.json({
      success: true,
      data: todo,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Verify a todo against blockchain
 * GET /api/todos/verify/:id
 */
const verifyTodo = async (req, res, next) => {
  try {
    const { id } = req.params;

    const todo = await Todo.findById(id);

    if (!todo) {
      return res.status(404).json({
        success: false,
        error: "Todo not found",
      });
    }

    if (!isOwner(todo.owner, req.userAddress)) {
      return res.status(403).json({
        success: false,
        error: "Access denied: You can only verify your own resources",
      });
    }

    // Get blockchain data
    const contract = blockchainService.getContract(todo.chainId);
    if (!contract) {
      return res.status(500).json({
        success: false,
        error: "Blockchain network not available",
      });
    }

    try {
      const blockchainTask = await contract.getTask(todo.blockchainId);

      if (!isOwner(blockchainTask.owner, req.userAddress)) {
        return res
          .status(403)
          .json({ success: false, error: "Task owner mismatch" });
      }

      // For IPFS-backed tasks, the on-chain description is "ipfs://CID"
      // while MongoDB holds the resolved text. Compare CID instead.
      const descriptionMatch = isIpfsCid(blockchainTask.description)
        ? todo.ipfsCid === blockchainTask.description.replace("ipfs://", "")
        : blockchainTask.description === todo.description;

      const isValid =
        blockchainTask.owner.toLowerCase() === todo.owner &&
        descriptionMatch &&
        blockchainTask.completed === todo.completed &&
        blockchainTask.deleted === todo.deleted;

      res.json({
        success: true,
        data: {
          isValid,
          cached: {
            description: todo.description,
            completed: todo.completed,
            deleted: todo.deleted,
            owner: todo.owner,
          },
          blockchain: {
            description: blockchainTask.description,
            completed: blockchainTask.completed,
            deleted: blockchainTask.deleted,
            owner: blockchainTask.owner.toLowerCase(),
          },
        },
      });
    } catch (blockchainError) {
      res.json({
        success: true,
        data: {
          isValid: false,
          error: "Task not found on blockchain or has been deleted",
        },
      });
    }
  } catch (error) {
    next(error);
  }
};

/**
 * Get user stats
 * GET /api/todos/:address/stats
 */
const getUserStats = async (req, res, next) => {
  try {
    const { address } = req.params;
    const { chainId } = req.query;
    const parsedChainId =
      chainId !== undefined && chainId !== "" ? Number(chainId) : undefined;

    const baseFilter = {
      owner: address.toLowerCase(),
      deleted: false,
      ...(parsedChainId !== undefined ? { chainId: parsedChainId } : {}),
    };

    const [total, completed, active] = await Promise.all([
      parsedChainId !== undefined
        ? Todo.countDocuments(baseFilter)
        : Todo.countByOwner(address),
      Todo.countDocuments({
        ...baseFilter,
        completed: true,
      }),
      Todo.countDocuments({
        ...baseFilter,
        completed: false,
      }),
    ]);

    res.json({
      success: true,
      data: {
        total,
        completed,
        active,
        completionRate: total > 0 ? ((completed / total) * 100).toFixed(2) : 0,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Sync a specific todo from blockchain
 * POST /api/todos/sync
 */
const syncTodoFromBlockchain = async (req, res, next) => {
  try {
    const { chainId, blockchainId } = req.body;

    if (!chainId || !blockchainId) {
      return res.status(400).json({
        success: false,
        error: "chainId and blockchainId are required",
      });
    }

    const contract = blockchainService.getContract(chainId);
    if (!contract) {
      return res.status(400).json({
        success: false,
        error: "Invalid chainId or blockchain not connected",
      });
    }

    const task = await contract.getTask(blockchainId);

    if (!isOwner(task.owner, req.userAddress)) {
      return res.status(403).json({
        success: false,
        error: "Access denied: You can only sync your own tasks",
      });
    }

    const todo = await upsertTaskFromChain(chainId, blockchainId, task);
    if (!todo) {
      return res
        .status(403)
        .json({ success: false, error: "Task owner mismatch" });
    }

    res.json({
      success: true,
      message: "Todo synced from blockchain",
      data: todo,
    });
  } catch (error) {
    if (error.message && error.message.includes("Task does not exist")) {
      return res.status(404).json({
        success: false,
        error: "Task not found on blockchain",
      });
    }
    next(error);
  }
};

/**
 * Batch sync todos for the authenticated user on a chain
 * POST /api/todos/sync-batch
 */
const syncTodosBatchFromBlockchain = async (req, res, next) => {
  try {
    const { chainId, blockchainIds } = req.body;

    const contract = blockchainService.getContract(chainId);
    if (!contract) {
      return res.status(400).json({
        success: false,
        error: "Invalid chainId or blockchain not connected",
      });
    }

    const synced = [];
    let skipped = 0;

    const syncOwnedTask = async (task, id) => {
      if (isOwner(task.owner, req.userAddress)) {
        const todo = await upsertTaskFromChain(chainId, id, task);
        if (todo) {
          synced.push(todo);
          return;
        }
      }
      skipped++;
    };

    if (blockchainIds?.length) {
      for (const id of new Set(blockchainIds)) {
        try {
          await syncOwnedTask(await contract.getTask(id), id);
        } catch {
          skipped++;
        }
      }
    } else {
      for await (const task of ownerTasks(contract, req.userAddress)) {
        try {
          await syncOwnedTask(task, task.id.toString());
        } catch {
          skipped++;
        }
      }
    }

    res.json({
      success: true,
      message: `Synced ${synced.length} todos from blockchain`,
      data: synced,
      skipped,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Restore a deleted todo
 * POST /api/todos/restore
 */
const restoreTodo = async (req, res, next) => {
  try {
    const { id } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        error: "Todo ID is required",
      });
    }

    const todo = await Todo.findById(id);

    if (!todo) {
      return res.status(404).json({
        success: false,
        error: "Todo not found",
      });
    }

    if (!isOwner(todo.owner, req.userAddress)) {
      return res.status(403).json({
        success: false,
        error: "Access denied: You can only restore your own resources",
      });
    }

    if (!todo.deleted) {
      return res.status(400).json({
        success: false,
        error: "Todo is not deleted",
      });
    }

    // A cache request cannot replace the wallet's restoreTask transaction.
    const contract = blockchainService.getContract(todo.chainId);
    if (!contract) {
      return res
        .status(503)
        .json({ success: false, error: "Network unavailable" });
    }
    const task = await contract.getTask(todo.blockchainId);
    if (!isOwner(task.owner, req.userAddress)) {
      return res
        .status(403)
        .json({ success: false, error: "Task owner mismatch" });
    }
    if (task.deleted !== false) {
      return res.status(409).json({
        success: false,
        error: "Restore the task on-chain first",
      });
    }
    await todo.markAsRestored();

    res.json({
      success: true,
      message: "Todo restored successfully",
      data: todo,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTodosByAddress,
  getTodoById,
  verifyTodo,
  getUserStats,
  syncTodoFromBlockchain,
  syncTodosBatchFromBlockchain,
  restoreTodo,
};
