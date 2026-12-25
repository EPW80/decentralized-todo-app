/**
 * From backend/ run node src/scripts/syncSpecificBlock.js <chainId> <fromBlock> [toBlock]
 */
require("ts-node/register/transpile-only");
require("dotenv").config();
const mongoose = require("mongoose");
const { Contract } = require("ethers");
const blockchainService = require("../services/blockchainService");
const {
  networks,
  contractAddresses,
  contractABI,
} = require("../config/blockchain");
const connectDB = require("../config/database");
const Todo = require("../models/Todo");

async function syncBlock(chainId, fromBlock, toBlock = fromBlock) {
  if (
    ![chainId, fromBlock, toBlock].every(Number.isSafeInteger) ||
    chainId < 1 ||
    fromBlock < 0 ||
    toBlock < fromBlock
  ) {
    throw new Error(
      "Usage: node src/scripts/syncSpecificBlock.js <chainId> <fromBlock> [toBlock]",
    );
  }

  const network = Object.values(networks).find((n) => n.chainId === chainId);
  const address = contractAddresses[chainId];
  if (!network?.rpcUrl || !address)
    throw new Error("Network or deployment unavailable");

  // Initialize only the selected provider, without starting automatic recovery.
  try {
    const provider = blockchainService.createResilientProvider(network);
    blockchainService.providers[chainId] = provider;
    if (Number((await provider.getNetwork()).chainId) !== chainId) {
      throw new Error("RPC network mismatch");
    }
    blockchainService.contracts[chainId] = new Contract(
      address,
      contractABI,
      provider,
    );
    await connectDB();
    await Todo.removeLegacyErrorTTL();
    if (
      !(await blockchainService.resyncFromBlock(chainId, fromBlock, toBlock))
    ) {
      throw new Error("Block sync failed");
    }
  } finally {
    await blockchainService.shutdown();
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  syncBlock(...process.argv.slice(2).map(Number)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = syncBlock;
