const mongoose = require("mongoose");

const syncStateSchema = new mongoose.Schema(
  {
    chainId: {
      type: Number,
      required: true,
      unique: true,
      index: true,
    },
    lastSyncedBlock: {
      type: Number,
      required: true,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

const SyncState = mongoose.model("SyncState", syncStateSchema);

module.exports = SyncState;
