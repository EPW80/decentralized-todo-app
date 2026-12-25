const EXPLORER_TX_BASE_URLS: Record<number, string> = {
  1: "https://etherscan.io/tx/",
  11155111: "https://sepolia.etherscan.io/tx/",
  137: "https://polygonscan.com/tx/",
  80002: "https://amoy.polygonscan.com/tx/",
  42161: "https://arbiscan.io/tx/",
  421614: "https://sepolia.arbiscan.io/tx/",
  10: "https://optimistic.etherscan.io/tx/",
  11155420: "https://sepolia-optimism.etherscan.io/tx/",
};

/**
 * Return a block explorer transaction URL for the given chainId and txHash,
 * or null for local/unsupported networks or missing hashes.
 */
export function getExplorerTxUrl(
  chainId: number | null | undefined,
  txHash: string | null | undefined,
): string | null {
  if (!chainId || !txHash || txHash.trim() === "") {
    return null;
  }
  const baseUrl = EXPLORER_TX_BASE_URLS[chainId];
  if (!baseUrl) {
    return null;
  }
  return `${baseUrl}${txHash}`;
}
