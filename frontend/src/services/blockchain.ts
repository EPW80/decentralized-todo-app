import { BrowserProvider, Contract } from "ethers";
import TodoListABI from "../contracts/TodoListV2ABI.json";
import { uploadDescription } from "./ipfs";

interface TaskStruct {
  id: bigint;
  owner: string;
  description: string;
  completed: boolean;
  deleted: boolean;
  createdAt: bigint;
  completedAt: bigint;
  deletedAt: bigint;
  dueDate: bigint;
}

const CONTRACT_ADDRESSES: Record<number, string> = {
  31337: import.meta.env.VITE_CONTRACT_ADDRESS_31337 || "",
  11155111: import.meta.env.VITE_CONTRACT_ADDRESS_11155111 || "",
  80002: import.meta.env.VITE_CONTRACT_ADDRESS_80002 || "",
  421614: import.meta.env.VITE_CONTRACT_ADDRESS_421614 || "",
  11155420: import.meta.env.VITE_CONTRACT_ADDRESS_11155420 || "",
};

async function assertWalletChain(provider: BrowserProvider, chainId: number) {
  if (Number(await provider.send("eth_chainId", [])) !== chainId) {
    throw new Error("Wallet network changed. Switch back and try again.");
  }
}

export const blockchainService = {
  // Get contract instance
  getContract(provider: BrowserProvider, chainId: number): Contract | null {
    const address = CONTRACT_ADDRESSES[chainId];
    if (!address) {
      console.error(`No contract address configured for chainId: ${chainId}`);
      return null;
    }

    return new Contract(address, TodoListABI, provider);
  },

  // Get contract with signer (for write operations)
  async getContractWithSigner(
    provider: BrowserProvider,
    chainId: number,
  ): Promise<Contract | null> {
    const address = CONTRACT_ADDRESSES[chainId];
    if (!address) {
      console.error(`No contract address configured for chainId: ${chainId}`);
      return null;
    }

    await assertWalletChain(provider, chainId);
    const signer = await provider.getSigner();
    return new Contract(address, TodoListABI, signer);
  },

  // Create a new task
  async createTask(
    provider: BrowserProvider,
    chainId: number,
    description: string,
    dueDate?: Date | null,
    onPhaseChange?: (phase: "ipfs" | "blockchain") => void,
  ) {
    const contract = await this.getContractWithSigner(provider, chainId);
    if (!contract) throw new Error("Contract not available");

    // Phase 1: Upload description to IPFS and store CID on-chain
    onPhaseChange?.("ipfs");
    const ipfsUri = await uploadDescription(description);

    // Phase 2: Submit on-chain transaction
    await assertWalletChain(provider, chainId);
    onPhaseChange?.("blockchain");
    const dueDateTimestamp = dueDate ? Math.floor(dueDate.getTime() / 1000) : 0;

    const tx = await contract.createTask(ipfsUri, dueDateTimestamp);
    const receipt = await tx.wait();

    // Extract taskId from event
    const event = receipt.logs.find(
      (log: { topics: readonly string[]; data: string }) => {
        try {
          const parsed = contract.interface.parseLog(log);
          return parsed?.name === "TaskCreated";
        } catch {
          return false;
        }
      },
    );

    if (event) {
      const parsed = contract.interface.parseLog(event);
      return {
        taskId: parsed?.args.taskId.toString(),
        transactionHash: receipt.hash,
      };
    }

    return { transactionHash: receipt.hash };
  },

  // Complete a task
  async completeTask(
    provider: BrowserProvider,
    chainId: number,
    taskId: string,
  ) {
    const contract = await this.getContractWithSigner(provider, chainId);
    if (!contract) throw new Error("Contract not available");

    const tx = await contract.completeTask(taskId);
    const receipt = await tx.wait();
    return { transactionHash: receipt.hash };
  },

  // Delete a task
  async deleteTask(provider: BrowserProvider, chainId: number, taskId: string) {
    const contract = await this.getContractWithSigner(provider, chainId);
    if (!contract) throw new Error("Contract not available");

    const tx = await contract.deleteTask(taskId);
    const receipt = await tx.wait();
    return { transactionHash: receipt.hash };
  },

  // Update a task's description
  async updateTask(
    provider: BrowserProvider,
    chainId: number,
    taskId: string,
    newDescription: string,
    onPhaseChange?: (phase: "ipfs" | "blockchain") => void,
  ) {
    const contract = await this.getContractWithSigner(provider, chainId);
    if (!contract) throw new Error("Contract not available");

    // Upload new description to IPFS and store CID on-chain
    onPhaseChange?.("ipfs");
    const ipfsUri = await uploadDescription(newDescription);

    await assertWalletChain(provider, chainId);
    onPhaseChange?.("blockchain");
    const tx = await contract.updateTask(taskId, ipfsUri);
    const receipt = await tx.wait();
    return { transactionHash: receipt.hash };
  },

  // Get a specific task
  async getTask(provider: BrowserProvider, chainId: number, taskId: string) {
    const contract = this.getContract(provider, chainId);
    if (!contract) throw new Error("Contract not available");

    const task = await contract.getTask(taskId);
    return {
      id: task.id.toString(),
      owner: task.owner,
      description: task.description,
      completed: task.completed,
      deleted: Boolean(task.deleted),
      createdAt: new Date(Number(task.createdAt) * 1000),
      completedAt:
        task.completedAt > 0 ? new Date(Number(task.completedAt) * 1000) : null,
      dueDate:
        task.dueDate && task.dueDate > 0
          ? new Date(Number(task.dueDate) * 1000)
          : null,
    };
  },

  // Get user's tasks
  async getUserTasks(
    provider: BrowserProvider,
    chainId: number,
    userAddress: string,
  ) {
    const contract = this.getContract(provider, chainId);
    if (!contract) throw new Error("Contract not available");

    const taskIds = await contract.getUserTasks(userAddress);
    return taskIds.map((id: bigint) => id.toString());
  },

  // Get user's task details
  async getUserTaskDetails(
    provider: BrowserProvider,
    chainId: number,
    userAddress: string,
  ) {
    const contract = this.getContract(provider, chainId);
    if (!contract) throw new Error("Contract not available");

    const tasks = await contract.getUserTaskDetails(userAddress, false);
    return tasks.map((task: TaskStruct) => ({
      id: task.id.toString(),
      owner: task.owner,
      description: task.description,
      completed: task.completed,
      deleted: Boolean(task.deleted),
      createdAt: new Date(Number(task.createdAt) * 1000),
      completedAt:
        task.completedAt > 0 ? new Date(Number(task.completedAt) * 1000) : null,
      dueDate:
        task.dueDate && task.dueDate > 0
          ? new Date(Number(task.dueDate) * 1000)
          : null,
    }));
  },

  // Get task count for user
  async getTaskCount(
    provider: BrowserProvider,
    chainId: number,
    userAddress: string,
  ) {
    const contract = this.getContract(provider, chainId);
    if (!contract) throw new Error("Contract not available");

    const count = await contract.getTaskCount(userAddress);
    return Number(count);
  },

  // Restore a deleted task
  async restoreTask(
    provider: BrowserProvider,
    chainId: number,
    taskId: string,
  ) {
    const contract = await this.getContractWithSigner(provider, chainId);
    if (!contract) throw new Error("Contract not available");

    const tx = await contract.restoreTask(taskId);
    const receipt = await tx.wait();
    return { transactionHash: receipt.hash };
  },

  // Check if network is supported
  isSupportedNetwork(chainId: number): boolean {
    return chainId in CONTRACT_ADDRESSES && CONTRACT_ADDRESSES[chainId] !== "";
  },

  // Get contract address for network
  getContractAddress(chainId: number): string | null {
    return CONTRACT_ADDRESSES[chainId] || null;
  },
};

export default blockchainService;
