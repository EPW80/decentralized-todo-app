import axios from "axios";
import type { Todo, UserStats, ApiResponse } from "../types/todo";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Add request interceptor for auth tokens if needed
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("authToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// Clear expired/invalid JWTs and notify Web3Context
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url: string = error?.config?.url || "";
    const isAuthEndpoint =
      url.includes("/auth/login") || url.includes("/auth/nonce");

    if (status === 401 && !isAuthEndpoint && typeof window !== "undefined") {
      const token = localStorage.getItem("authToken");
      if (!token || error.config?.headers?.Authorization !== `Bearer ${token}`) {
        return Promise.reject(error);
      }
      localStorage.removeItem("authToken");
      localStorage.removeItem("walletConnected");
      window.dispatchEvent(new CustomEvent("auth:expired"));
    }

    return Promise.reject(error);
  },
);

export interface TodoQueryOptions {
  chainId?: number;
  search?: string;
  dueFilter?: "all" | "overdue" | "today" | "week";
  sort?: "newest" | "oldest" | "dueDate" | "alpha";
}

// API methods
export const apiService = {
  // Health check
  async getHealth() {
    const response = await api.get("/health");
    return response.data;
  },

  // Authentication
  async getNonce(address: string) {
    const response = await api.get(`/auth/nonce/${address}`);
    return response.data;
  },

  async login(address: string, signature: string, message: string) {
    const response = await api.post("/auth/login", {
      address,
      signature,
      message,
    });
    return response.data;
  },

  // Pin task description to IPFS via authenticated backend proxy
  async pinDescription(description: string): Promise<string> {
    const response = await api.post<ApiResponse<{ ipfsUri: string }>>(
      "/ipfs/pin",
      { description },
    ).catch((error: unknown) => {
      if (axios.isAxiosError(error) && (error.response?.status ?? 0) >= 500) {
        throw new Error(error.response?.status === 503
          ? "Task storage is unavailable. Please contact the site administrator."
          : "Could not upload the task to IPFS. Please try again.");
      }
      throw error;
    });
    if (!response.data.success || !response.data.data?.ipfsUri) {
      throw new Error(response.data.error || "Failed to pin description to IPFS");
    }
    return response.data.data.ipfsUri;
  },

  // Get todos by address
  async getTodosByAddress(
    address: string,
    includeCompleted: boolean = true,
    includeDeleted: boolean = false,
    options?: TodoQueryOptions,
  ): Promise<ApiResponse<Todo[]>> {
    const params: Record<string, unknown> = {
      includeCompleted,
      includeDeleted,
    };
    if (options?.chainId !== undefined) params.chainId = options.chainId;
    if (options?.search) params.search = options.search;
    if (options?.dueFilter && options.dueFilter !== "all") {
      params.dueFilter = options.dueFilter;
      if (options.dueFilter === "today" || options.dueFilter === "week") {
        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const end = new Date(start);
        end.setDate(start.getDate() + (options.dueFilter === "today" ? 1 : 7));
        params.dueStart = start.toISOString();
        params.dueEnd = end.toISOString();
      }
    }
    if (options?.sort) params.sort = options.sort;

    const response = await api.get(`/todos/${address}`, { params });
    return response.data;
  },

  // Get specific todo by ID
  async getTodoById(id: string): Promise<ApiResponse<Todo>> {
    const response = await api.get(`/todos/todo/${id}`);
    return response.data;
  },

  // Verify todo against blockchain
  async verifyTodo(id: string) {
    const response = await api.get(`/todos/verify/${id}`);
    return response.data;
  },

  // Get user statistics
  async getUserStats(
    address: string,
    chainId?: number,
  ): Promise<ApiResponse<UserStats>> {
    const response =
      chainId !== undefined
        ? await api.get(`/todos/${address}/stats`, { params: { chainId } })
        : await api.get(`/todos/${address}/stats`);
    return response.data;
  },

  // Sync todo from blockchain
  async syncTodoFromBlockchain(
    chainId: number,
    blockchainId: string,
  ): Promise<ApiResponse<Todo>> {
    const response = await api.post("/todos/sync", {
      chainId,
      blockchainId,
    });
    return response.data;
  },

  // Batch sync todos from blockchain
  async syncTodosBatchFromBlockchain(
    chainId: number,
    blockchainIds?: string[],
  ): Promise<ApiResponse<Todo[]>> {
    const response = await api.post("/todos/sync-batch", {
      chainId,
      ...(blockchainIds ? { blockchainIds } : {}),
    });
    return response.data;
  },
};

export default apiService;
