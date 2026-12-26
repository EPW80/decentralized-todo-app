const logger = require("../utils/logger");

const PINATA_API_URL = "https://api.pinata.cloud";

const getDedicatedGateway = (): string | null => {
  const raw = process.env.PINATA_GATEWAY_URL || "";
  if (!raw) return null;
  const trimmed = raw.replace(/\/+$/, "");
  return trimmed.endsWith("/ipfs") ? `${trimmed}/` : `${trimmed}/ipfs/`;
};

const IPFS_GATEWAY =
  process.env.IPFS_GATEWAY || "https://gateway.pinata.cloud/ipfs/";
const IPFS_GATEWAY_FALLBACK =
  process.env.IPFS_GATEWAY_FALLBACK || "https://ipfs.io/ipfs/";
const IPFS_GATEWAY_TERTIARY = "https://dweb.link/ipfs/";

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
function gatewayUrl(gateway: string, cid: string): string {
  const base = gateway.endsWith("/") ? gateway : `${gateway}/`;
  return `${base}${cid}`;
}

/**
 * Fetch JSON content from an IPFS gateway.
 * Uses Node 18+ native fetch.
 */
async function fetchFromGateway(
  gateway: string,
  cid: string,
): Promise<unknown> {
  const url = gatewayUrl(gateway, cid);
  const response = await fetch(url, {
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Gateway returned ${response.status}: ${url}`);
  }

  return response.json();
}

export interface ResolvedDescription {
  text: string;
  cid: string | null;
}

/**
 * Pin a task description JSON envelope to IPFS via Pinata and return an ipfs:// URI.
 */
export async function pinDescription(text: string): Promise<string> {
  const pinataJwt = process.env.PINATA_JWT?.trim();
  if (!pinataJwt) {
    const err = new Error(
      "IPFS upload not configured — PINATA_JWT is missing",
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }

  if (/[^\x21-\x7e]/.test(pinataJwt)) {
    throw Object.assign(new Error("IPFS upload credentials are misconfigured"), {
      statusCode: 503,
    });
  }

  const payload = {
    pinataContent: {
      description: text,
      version: 1,
      timestamp: Date.now(),
    },
    pinataMetadata: {
      name: `todo-${Date.now()}`,
    },
  };

  let credentialsRejected = false;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(`${PINATA_API_URL}/pinning/pinJSONToIPFS`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${pinataJwt}`,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          credentialsRejected = true;
          break;
        }
        throw new Error("Pinata upload failed");
      }

      const data = (await response.json()) as { IpfsHash?: string };
      if (!data.IpfsHash) {
        throw new Error("Pinata response missing IpfsHash");
      }

      return `ipfs://${data.IpfsHash}`;
    } catch {
      // Fetch errors can include the entire Authorization header.
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }

  const message = credentialsRejected
    ? "IPFS upload credentials were rejected"
    : "IPFS upload failed. Please try again.";
  throw Object.assign(new Error(message), {
    statusCode: credentialsRejected ? 503 : 502,
  });
}

/**
 * Resolve a description value that may be an IPFS CID or plain text.
 *
 * - If the value starts with "ipfs://", fetches the JSON envelope from
 *   IPFS gateways (Pinata dedicated -> primary -> fallback -> dweb.link) and returns the description text.
 * - If it's plain text, returns it unchanged with cid: null.
 *
 * On resolution failure, returns the raw ipfs:// URI as text so the caller
 * can decide how to handle it (e.g. set syncStatus: 'error').
 */
export async function resolveDescription(
  rawDescription: string,
): Promise<ResolvedDescription> {
  if (!isIpfsCid(rawDescription)) {
    return { text: rawDescription, cid: null };
  }

  const cid = extractCid(rawDescription);
  const dedicated = getDedicatedGateway();
  const gateways = Array.from(
    new Set(
      [
        dedicated,
        IPFS_GATEWAY,
        IPFS_GATEWAY_FALLBACK,
        IPFS_GATEWAY_TERTIARY,
      ].filter((g): g is string => Boolean(g)),
    ),
  );

  for (const gw of gateways) {
    try {
      const data = (await fetchFromGateway(gw, cid)) as Record<string, unknown>;

      const text = typeof data === "string" ? data : data?.description;
      if (typeof text !== "string" || !text.trim() || text.length > 500) {
        throw new Error("Invalid task description from IPFS gateway");
      }
      return { text, cid };
    } catch (err) {
      const error = err as Error;
      logger.warn(`Failed to resolve CID ${cid} via ${gw}: ${error.message}`);
    }
  }

  // All gateways failed — return the raw URI so the caller can retry later
  logger.error(`Failed to resolve IPFS CID ${cid} from all gateways`);
  return { text: rawDescription, cid };
}

module.exports = { isIpfsCid, extractCid, pinDescription, resolveDescription };
export default { isIpfsCid, extractCid, pinDescription, resolveDescription };
