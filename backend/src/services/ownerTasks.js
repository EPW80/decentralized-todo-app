// Read all task states (including trash) without one RPC per task.
async function* ownerTasks(contract, owner) {
  const pageSize = 100;
  if (typeof contract.getUserTaskDetailsPaginated === "function") {
    for (let offset = 0; ; offset += pageSize) {
      let page;
      try {
        page = await contract.getUserTaskDetailsPaginated(
          owner,
          true,
          offset,
          pageSize,
        );
      } catch (error) {
        // Older proxies have the original getter only, even with a new ABI.
        if (offset !== 0 || error.code !== "CALL_EXCEPTION") throw error;
        break;
      }
      yield* page;
      if (page.length < pageSize) return;
    }
  }
  yield* await contract.getUserTaskDetails(owner, true);
}

module.exports = ownerTasks;
