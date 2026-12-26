const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Helper script to interact with deployed TodoList contract
 * Usage: npx hardhat run scripts/interact.js --network localhost
 */

async function main() {
  // Get network
  const network = await hre.ethers.provider.getNetwork();
  console.log(`Network: ${network.name} (chainId: ${network.chainId})`);

  // Load deployment info
  const deploymentFile = path.join(
    __dirname,
    "..",
    "deployments",
    `deployment-${network.chainId}.json`
  );

  if (!fs.existsSync(deploymentFile)) {
    console.error("Deployment file not found. Please deploy the contract first.");
    process.exit(1);
  }

  const deploymentInfo = JSON.parse(fs.readFileSync(deploymentFile, "utf8"));
  const todoListAddress =
    deploymentInfo.contracts?.TodoListV2?.address ||
    deploymentInfo.proxy ||
    deploymentInfo.contracts?.TodoList?.address;

  console.log(`TodoListV2 Contract Address: ${todoListAddress}`);

  // Get contract instance
  const TodoListV2 = await hre.ethers.getContractFactory("TodoListV2");
  const todoList = TodoListV2.attach(todoListAddress);

  // Get signer
  const [signer] = await hre.ethers.getSigners();
  console.log(`Interacting as: ${signer.address}\n`);

  // Track only the tasks created by this invocation on a non-empty deployment.
  async function createExample(description) {
    const receipt = await (await todoList.createTask(description, 0)).wait();
    const created = receipt.logs.find((log) => log.eventName === "TaskCreated");
    if (!created) throw new Error("TaskCreated event missing from receipt");
    return created.args.taskId;
  }

  const firstId = await createExample("Buy groceries");
  await createExample("Complete project documentation");
  const thirdId = await createExample("Review pull requests");

  // Get all user tasks
  console.log("=== Retrieving Tasks ===");
  const taskCount = await todoList.getTaskCount(signer.address);
  console.log(`Total tasks for user: ${taskCount}`);

  const userTasks = await todoList.getUserTasks(signer.address);
  console.log(`Task IDs: ${userTasks.join(", ")}\n`);

  // Get task details
  console.log("=== Task Details ===");
  for (const taskId of userTasks) {
    const task = await todoList.getTask(taskId);
    console.log(`Task ${taskId}:`);
    console.log(`  Description: ${task.description}`);
    console.log(`  Completed: ${task.completed}`);
    console.log(`  Owner: ${task.owner}`);
    console.log(`  Created At: ${new Date(Number(task.createdAt) * 1000).toLocaleString()}`);
    console.log();
  }

  // Complete task 1
  console.log("=== Completing Task 1 ===");
  tx = await todoList.completeTask(firstId);
  await tx.wait();
  console.log("Task 1 marked as completed!\n");

  // Check completion status
  const isCompleted = await todoList.isTaskCompleted(firstId);
  console.log(`Task 1 completed status: ${isCompleted}\n`);

  // Get updated task details
  const completedTask = await todoList.getTask(firstId);
  console.log("Updated Task 1 Details:");
  console.log(`  Completed: ${completedTask.completed}`);
  console.log(
    `  Completed At: ${new Date(Number(completedTask.completedAt) * 1000).toLocaleString()}`
  );
  console.log();

  // Delete task 3
  console.log("=== Deleting Task 3 ===");
  tx = await todoList.deleteTask(thirdId);
  await tx.wait();
  console.log("Task 3 deleted!\n");

  // Get final task count
  const finalCount = await todoList.getTaskCount(signer.address);
  console.log(`Final task count: ${finalCount}`);

  const finalTasks = await todoList.getUserTasks(signer.address);
  console.log(`All task IDs (including deleted): ${finalTasks.join(", ")}\n`);

  // Get total task count across all users
  const totalTasks = await todoList.getTotalTaskCount();
  console.log(`Total tasks created (all users): ${totalTasks}`);

  console.log("\n=== Interaction Complete ===");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
