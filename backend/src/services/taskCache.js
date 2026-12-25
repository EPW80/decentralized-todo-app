const Todo = require("../models/Todo");
const { resolveDescription } = require("./ipfsService");

const dateFromSeconds = (value) =>
  value ? new Date(Number(value) * 1000) : null;

// A redeployment can reuse task IDs. Never return or overwrite another owner's row.
async function upsertTaskFromChain(chainId, blockchainId, task) {
  const owner = task.owner.toLowerCase();
  let todo = await Todo.findByBlockchainId(chainId, blockchainId);
  if (todo && todo.owner !== owner) return null;

  const cached =
    todo?.ipfsCid &&
    task.description === `ipfs://${todo.ipfsCid}` &&
    todo.syncStatus === "synced";
  const resolved = cached
    ? { text: todo.description, cid: todo.ipfsCid }
    : await resolveDescription(task.description);

  const fields = {
    description: resolved.text,
    ipfsCid: resolved.cid,
    completed: task.completed,
    blockchainCreatedAt: dateFromSeconds(task.createdAt),
    blockchainCompletedAt: task.completed
      ? dateFromSeconds(task.completedAt)
      : null,
    dueDate: dateFromSeconds(task.dueDate),
    deleted: task.deleted,
    deletedAt: task.deleted ? dateFromSeconds(task.deletedAt) : null,
    syncStatus:
      resolved.cid && resolved.text === task.description ? "error" : "synced",
    lastSyncedAt: new Date(),
  };

  if (!todo) {
    todo = new Todo({ chainId, blockchainId, owner, ...fields });
    try {
      await todo.save();
      return todo;
    } catch (error) {
      // A TaskCreated listener may have inserted this row while resolving IPFS.
      if (error.code !== 11000) throw error;
      todo = await Todo.findByBlockchainId(chainId, blockchainId);
      if (!todo || todo.owner !== owner) return null;
    }
  }
  Object.assign(todo, fields);
  await todo.save();
  return todo;
}

module.exports = upsertTaskFromChain;
