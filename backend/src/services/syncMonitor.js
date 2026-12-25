const logger = require("../utils/logger");
const Todo = require("../models/Todo");
const { resolveDescription } = require("./ipfsService");

const ownerTasks = require("./ownerTasks");
const upsertTaskFromChain = require("./taskCache");

class SyncMonitor {
  constructor(blockchainService) {
    this.blockchainService = blockchainService;
    this.checkInterval = parseInt(process.env.SYNC_CHECK_INTERVAL) || 30000; // 30 seconds default
    this.timer = null;
    this.isRunning = false;
  }

  /**
   * Start the sync monitor
   */
  start() {
    if (this.isRunning) {
      logger.warn("Sync monitor already running");
      return;
    }

    this.isRunning = true;
    this.timer = setInterval(() => this.checkSync(), this.checkInterval);
    logger.info(
      `✓ Sync monitor started (checking every ${this.checkInterval}ms)`,
    );
  }

  /**
   * Stop the sync monitor
   */
  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.isRunning = false;
    logger.info("Sync monitor stopped");
    return this.inFlight;
  }

  /**
   * Check if database is in sync with blockchain
   * Fixes any out-of-sync tasks and retries failed IPFS resolutions automatically
   */
  async checkSync() {
    if (this.inFlight) return this.inFlight;
    this.inFlight = this.runChecks().finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  async runChecks() {
    try {
      const chains = Object.keys(this.blockchainService.contracts);

      for (const chainId of chains) {
        const parsedChainId = parseInt(chainId);
        await this.checkChainSync(parsedChainId);
        await this.retryFailedIpfsResolutions(parsedChainId);
      }
    } catch (error) {
      logger.error("Error in sync monitor:", {
        error: error.message,
        stack: error.stack,
      });
    }
  }

  /**
   * Retry resolving IPFS CIDs for tasks previously marked syncStatus: 'error'
   */
  async retryFailedIpfsResolutions(chainId) {
    try {
      const failedDocs = await Todo.find({
        chainId,
        syncStatus: "error",
        ipfsCid: { $ne: null },
      })
        .sort({ lastSyncedAt: 1 })
        .limit(25)
        .lean();

      for (const doc of failedDocs) {
        try {
          const uri = `ipfs://${doc.ipfsCid}`;
          const resolved = await resolveDescription(uri);
          const recovered = resolved.text && resolved.text !== uri;
          // Rotate failures to the end. A concurrent edit must win over a retry.
          await Todo.updateOne(
            { _id: doc._id, ipfsCid: doc.ipfsCid, syncStatus: "error" },
            {
              $set: {
                lastSyncedAt: new Date(),
                ...(recovered
                  ? { description: resolved.text, syncStatus: "synced" }
                  : {}),
              },
            },
          );
        } catch (err) {
          logger.debug(
            `IPFS retry still failing for ${doc.ipfsCid}: ${err.message}`,
          );
        }
      }
    } catch (error) {
      logger.debug(
        `Skipped IPFS retry pass for chain ${chainId}: ${error.message}`,
      );
    }
  }

  /**
   * Check sync for a specific chain.
   * Uses batched per-owner getUserTaskDetails when available to avoid N+1 RPC calls.
   */
  async checkChainSync(chainId) {
    const contract = this.blockchainService.contracts[chainId];
    if (!contract) return;

    try {
      const dbTasks = await Todo.find({ chainId })
        .select("blockchainId owner completed deleted description ipfsCid")
        .lean();

      let syncedCount = 0;
      let outOfSyncCount = 0;

      // Fast path: batch by unique owner using contract.getUserTaskDetails(owner, true)
      const owners = Array.from(
        new Set(dbTasks.map((t) => t.owner).filter(Boolean)),
      );
      if (
        (typeof contract.getUserTaskDetails === "function" ||
          typeof contract.getUserTaskDetailsPaginated === "function") &&
        owners.length > 0
      ) {
        const dbByBlockchainId = new Map(
          dbTasks.map((t) => [String(t.blockchainId), t]),
        );

        for (const owner of owners) {
          try {
            for await (const task of ownerTasks(contract, owner)) {
              if (task.owner.toLowerCase() !== owner) continue;
              const id = task.id.toString();
              const cached = dbByBlockchainId.get(id);
              const description = cached?.ipfsCid
                ? `ipfs://${cached.ipfsCid}`
                : cached?.description;

              if (
                cached &&
                cached.deleted === task.deleted &&
                cached.completed === task.completed &&
                description === task.description
              ) {
                continue;
              }

              outOfSyncCount++;
              try {
                if (await upsertTaskFromChain(chainId, id, task)) syncedCount++;
              } catch (err) {
                logger.warn(
                  `Could not reconcile task ${id} on chain ${chainId}: ${err.message}`,
                );
              }
            }
          } catch (ownerError) {
            logger.debug(
              `Could not batch-sync owner ${owner} on chain ${chainId}:`,
              ownerError.message,
            );
          }
        }
      } else {
        // Fallback path for contracts/mocks without getUserTaskDetails
        for (const dbTask of dbTasks) {
          try {
            const blockchainTask = await contract.getTask(dbTask.blockchainId);

            if (blockchainTask.completed !== dbTask.completed) {
              outOfSyncCount++;
              logger.warn(
                `🔄 Task ${dbTask.blockchainId} out of sync on chain ${chainId}:`,
                {
                  database: { completed: dbTask.completed },
                  blockchain: { completed: blockchainTask.completed },
                },
              );

              if (blockchainTask.completed && !dbTask.completed) {
                await this.blockchainService.syncTaskCompleted(
                  chainId,
                  BigInt(dbTask.blockchainId),
                  blockchainTask.completedAt,
                );
                syncedCount++;
                logger.info(
                  `✓ Auto-synced TaskCompleted: ${dbTask.blockchainId} on chain ${chainId}`,
                );
              }
            } else if (
              blockchainTask.deleted &&
              !dbTask.deleted &&
              this.blockchainService.syncTaskDeleted
            ) {
              outOfSyncCount++;
              await this.blockchainService.syncTaskDeleted(
                chainId,
                BigInt(dbTask.blockchainId),
              );
              syncedCount++;
            }
          } catch (error) {
            if (!error.message.includes("Task not found")) {
              logger.debug(
                `Could not check task ${dbTask.blockchainId}:`,
                error.message,
              );
            }
          }
        }
      }

      if (outOfSyncCount > 0) {
        logger.info(
          `Sync check for chain ${chainId}: ${syncedCount}/${outOfSyncCount} tasks auto-synced`,
        );
      }
    } catch (error) {
      logger.error(`Error checking sync for chain ${chainId}:`, {
        error: error.message,
        stack: error.stack,
      });
    }
  }
}

module.exports = SyncMonitor;
