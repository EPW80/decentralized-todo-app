const mongoose = require("mongoose");

const todoSchema = new mongoose.Schema(
  {
    // Blockchain-specific fields
    blockchainId: {
      type: String,
      required: true,
      index: true,
    },
    chainId: {
      type: Number,
      required: true,
      index: true,
    },
    transactionHash: {
      type: String,
      required: false, // Optional - not available when syncing directly from contract
      default: "",
    },

    // Task data (mirrors smart contract)
    owner: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
      validate: {
        validator: function (v) {
          return /^0x[a-fA-F0-9]{40}$/.test(v);
        },
        message: (props) => `${props.value} is not a valid Ethereum address!`,
      },
    },
    description: {
      type: String,
      required: true,
      maxlength: 500,
      trim: true,
    },
    ipfsCid: {
      type: String,
      default: null,
    },
    completed: {
      type: Boolean,
      default: false,
      index: true,
    },

    // Timestamps (from blockchain)
    blockchainCreatedAt: {
      type: Date,
      required: true,
    },
    blockchainCompletedAt: {
      type: Date,
      default: null,
    },
    dueDate: {
      type: Date,
      default: null,
      index: true, // Index for filtering by due date
    },

    // Sync status
    syncStatus: {
      type: String,
      enum: ["synced", "pending", "error"],
      default: "synced",
    },
    lastSyncedAt: {
      type: Date,
      default: Date.now,
    },

    // Metadata
    deleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true, // Adds createdAt and updatedAt for MongoDB
  },
);

// Compound indexes for common queries
todoSchema.index({ owner: 1, deleted: 1, completed: 1 });
todoSchema.index({ chainId: 1, blockchainId: 1 }, { unique: true });

// Performance optimization indexes
// Index for time-based queries (e.g., recent tasks)
todoSchema.index({ blockchainCreatedAt: -1 });

// Compound index for user-specific time queries (most common query pattern)
todoSchema.index({ owner: 1, blockchainCreatedAt: -1 });

// Compound index for due date queries (overdue tasks, upcoming tasks)
todoSchema.index({ owner: 1, dueDate: 1, completed: 1, deleted: 1 });

// Index for monitoring sync health and retry logic
todoSchema.index({ syncStatus: 1, lastSyncedAt: 1 });

// Sparse index for IPFS-backed tasks
todoSchema.index({ ipfsCid: 1 }, { sparse: true });

// TTL index to automatically delete error status documents after 24 hours
// This prevents the database from accumulating stale error records
todoSchema.index(
  { lastSyncedAt: 1 },
  {
    expireAfterSeconds: 86400, // 24 hours
    partialFilterExpression: { syncStatus: "error" },
  },
);

// Instance methods
todoSchema.methods.markAsCompleted = function (blockchainCompletedAt) {
  this.completed = true;
  this.blockchainCompletedAt = blockchainCompletedAt;
  this.lastSyncedAt = new Date();
  return this.save();
};

todoSchema.methods.markAsDeleted = function () {
  this.deleted = true;
  this.deletedAt = new Date();
  this.lastSyncedAt = new Date();
  return this.save();
};

todoSchema.methods.markAsRestored = function () {
  this.deleted = false;
  this.deletedAt = null;
  this.syncStatus = "synced";
  this.lastSyncedAt = new Date();
  return this.save();
};

todoSchema.methods.updateDescription = function (newDescription) {
  this.description = newDescription;
  this.lastSyncedAt = new Date();
  return this.save();
};

// Static methods
todoSchema.statics.findByOwner = function (
  ownerAddress,
  includeCompleted = true,
  includeDeleted = false,
) {
  const query = {
    owner: ownerAddress.toLowerCase(),
  };

  if (!includeCompleted) {
    query.completed = false;
  }

  if (!includeDeleted) {
    query.deleted = false;
  }

  // Use blockchainCreatedAt for sorting to leverage the compound index
  return this.find(query).sort({ blockchainCreatedAt: -1 });
};

todoSchema.statics.findByOwnerWithFilters = function (
  ownerAddress,
  filters = {},
) {
  const query = {
    owner: ownerAddress.toLowerCase(),
  };

  // Apply completed filter
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  if (filters.includeCompleted === false) {
    query.completed = false;
  }

  // Apply deleted filter
  if (!filters.includeDeleted) {
    query.deleted = false;
  }
  if (filters.chainId !== undefined && filters.chainId !== null) {
    query.chainId = Number(filters.chainId);
  }


  // Apply escaped search filter to prevent ReDoS / regex injection
  if (filters.search) {
    query.description = { $regex: escapeRegex(filters.search), $options: "i" };
  }

  // Apply due date filter
  if (filters.dueFilter && filters.dueFilter !== "all") {
    const now = new Date();
    const today = filters.dueStart
      ? new Date(filters.dueStart)
      : new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const weekEnd = new Date(today);
    weekEnd.setDate(weekEnd.getDate() + 7);

    switch (filters.dueFilter) {
      case "overdue":
        query.dueDate = { $lt: now, $ne: null };
        query.completed = false;
        break;
      case "today":
        query.dueDate = {
          $gte: today,
          $lt: filters.dueEnd ? new Date(filters.dueEnd) : tomorrow,
        };
        break;
      case "week":
        query.dueDate = {
          $gte: today,
          $lt: filters.dueEnd ? new Date(filters.dueEnd) : weekEnd,
        };
        break;
    }
  }

  // Build sort option
  let sortOption = { blockchainCreatedAt: -1 }; // default
  if (filters.sort) {
    switch (filters.sort) {
      case "oldest":
        sortOption = { blockchainCreatedAt: 1 };
        break;
      case "dueDate":
        sortOption = { dueDate: 1, blockchainCreatedAt: -1 };
        break;
      case "alpha":
        sortOption = { description: 1 };
        break;
      case "newest":
      default:
        sortOption = { blockchainCreatedAt: -1 };
        break;
    }
  }

  return this.find(query).sort(sortOption);
};

todoSchema.statics.findByBlockchainId = function (chainId, blockchainId) {
  return this.findOne({ chainId, blockchainId });
};

todoSchema.statics.countByOwner = function (ownerAddress) {
  return this.countDocuments({
    owner: ownerAddress.toLowerCase(),
    deleted: false,
  });
};

// Pre-save middleware
todoSchema.pre("save", function (next) {
  // Ensure owner address is lowercase
  if (this.owner) {
    this.owner = this.owner.toLowerCase();
  }
  next();
});

const Todo = mongoose.model("Todo", todoSchema);

module.exports = Todo;
