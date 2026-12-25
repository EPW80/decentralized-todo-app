import axios from "axios";
import { apiService } from "./api";

const dedicatedGateway = import.meta.env.VITE_PINATA_GATEWAY_URL || "";
const normalizedDedicated = dedicatedGateway
  ? dedicatedGateway.replace(/\/+$/, "").endsWith("/ipfs")
    ? `${dedicatedGateway.replace(/\/+$/, "")}/`
    : `${dedicatedGateway.replace(/\/+$/, "")}/ipfs/`
  : "";

const IPFS_GATEWAY =
  normalizedDedicated ||
  import.meta.env.VITE_IPFS_GATEWAY ||
  "https://gateway.pinata.cloud/ipfs/";

/**
 * Check whether a value is an IPFS CID reference (prefixed with ipfs://).
 */
export function isIpfsCid(value: string): boolean {
  return value.startsWith("ipfs://");
}

/**
 * Extract the raw CID from an ipfs:// URI.
 */
export function extractCid(uri: string): string {
  return uri.replace("ipfs://", "");
}

/**
 * Build a gateway URL for a given CID.
 */
export function gatewayUrl(cid: string): string {
  const base = IPFS_GATEWAY.endsWith("/") ? IPFS_GATEWAY : `${IPFS_GATEWAY}/`;
  return `${base}${cid}`;
}

/**
 * Upload a task description to IPFS via the authenticated backend proxy
 * and return an ipfs:// URI.
 */
export async function uploadDescription(text: string): Promise<string> {
  return apiService.pinDescription(text);
}

/**
 * Resolve an IPFS CID to its description text via the gateway.
 * Returns the original string unchanged if it's not an ipfs:// URI.
 */
export async function resolveDescription(value: string): Promise<string> {
  if (!isIpfsCid(value)) return value;

  const cid = extractCid(value);
  const url = gatewayUrl(cid);

  const response = await axios.get(url, { timeout: 10000 });
  const data = response.data;

  if (typeof data === "object" && data.description) {
    return data.description;
  }

  // Fallback: return raw content if it's a plain string
  return typeof data === "string" ? data : JSON.stringify(data);
}

export const ipfsService = {
  isIpfsCid,
  extractCid,
  gatewayUrl,
  uploadDescription,
  resolveDescription,
};

export default ipfsService;
