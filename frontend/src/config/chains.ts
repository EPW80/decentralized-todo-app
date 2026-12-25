import { networkThemes } from "./networkThemes";

export interface NativeCurrency {
  name: string;
  symbol: string;
  decimals: number;
}

export interface ChainConfig {
  rpcUrl: string;
  nativeCurrency: NativeCurrency;
  /** Block explorer base URL without a trailing slash; null if the chain has none */
  explorerUrl: string | null;
}

/** Parameters of a `wallet_addEthereumChain` request (EIP-3085) */
export interface AddChainParameters {
  chainId: string;
  chainName: string;
  nativeCurrency: NativeCurrency;
  rpcUrls: string[];
  blockExplorerUrls?: string[];
}

const ETHER: NativeCurrency = { name: "Ether", symbol: "ETH", decimals: 18 };
const SEPOLIA_ETHER: NativeCurrency = {
  name: "Sepolia Ether",
  symbol: "ETH",
  decimals: 18,
};
const POL: NativeCurrency = { name: "POL", symbol: "POL", decimals: 18 };

// Wallet and explorer data for every chain in `networkThemes`. The RPC URLs are
// public, keyless endpoints because they are handed to the user's wallet.
export const chainConfigs: Record<number, ChainConfig> = {
  // Ethereum Mainnet
  1: {
    rpcUrl: "https://ethereum-rpc.publicnode.com",
    nativeCurrency: ETHER,
    explorerUrl: "https://etherscan.io",
  },

  // Sepolia Testnet
  11155111: {
    rpcUrl: "https://ethereum-sepolia-rpc.publicnode.com",
    nativeCurrency: SEPOLIA_ETHER,
    explorerUrl: "https://sepolia.etherscan.io",
  },

  // Polygon
  137: {
    rpcUrl: "https://polygon.drpc.org",
    nativeCurrency: POL,
    explorerUrl: "https://polygonscan.com",
  },

  // Polygon Amoy Testnet
  80002: {
    rpcUrl: "https://polygon-amoy.drpc.org",
    nativeCurrency: POL,
    explorerUrl: "https://amoy.polygonscan.com",
  },

  // Arbitrum
  42161: {
    rpcUrl: "https://arb1.arbitrum.io/rpc",
    nativeCurrency: ETHER,
    explorerUrl: "https://arbiscan.io",
  },

  // Arbitrum Sepolia Testnet
  421614: {
    rpcUrl: "https://sepolia-rollup.arbitrum.io/rpc",
    nativeCurrency: SEPOLIA_ETHER,
    explorerUrl: "https://sepolia.arbiscan.io",
  },

  // Optimism
  10: {
    rpcUrl: "https://mainnet.optimism.io",
    nativeCurrency: ETHER,
    explorerUrl: "https://optimistic.etherscan.io",
  },

  // Optimism Sepolia Testnet
  11155420: {
    rpcUrl: "https://sepolia.optimism.io",
    nativeCurrency: SEPOLIA_ETHER,
    explorerUrl: "https://sepolia-optimism.etherscan.io",
  },

  // Localhost/Hardhat
  31337: {
    rpcUrl: "http://127.0.0.1:8545",
    nativeCurrency: ETHER,
    explorerUrl: null,
  },
};

/**
 * Get the block explorer link for a transaction, or null if the chain is
 * unknown or has no explorer
 */
export const getExplorerTxUrl = (
  chainId: number | null,
  txHash: string,
): string | null => {
  const explorerUrl = chainId ? chainConfigs[chainId]?.explorerUrl : null;
  return explorerUrl ? `${explorerUrl}/tx/${txHash}` : null;
};

/**
 * Get the `wallet_addEthereumChain` parameters for a supported chain
 */
export const getAddChainParameters = (chainId: number): AddChainParameters => {
  const { rpcUrl, nativeCurrency, explorerUrl } = chainConfigs[chainId];
  return {
    chainId: `0x${chainId.toString(16)}`,
    chainName: networkThemes[chainId].name,
    nativeCurrency,
    rpcUrls: [rpcUrl],
    ...(explorerUrl && { blockExplorerUrls: [explorerUrl] }),
  };
};
