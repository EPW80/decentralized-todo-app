import { describe, it, expect } from 'vitest';
import { chainConfigs, getAddChainParameters, getExplorerTxUrl } from '../../config/chains';
import { networkThemes } from '../../config/networkThemes';

// [chainId, hex id, currency symbol, RPC URL, explorer URL]
const expected: [number, string, string, string, string | null][] = [
  [1, '0x1', 'ETH', 'https://ethereum-rpc.publicnode.com', 'https://etherscan.io'],
  [11155111, '0xaa36a7', 'ETH', 'https://ethereum-sepolia-rpc.publicnode.com', 'https://sepolia.etherscan.io'],
  [137, '0x89', 'POL', 'https://polygon.drpc.org', 'https://polygonscan.com'],
  [80002, '0x13882', 'POL', 'https://polygon-amoy.drpc.org', 'https://amoy.polygonscan.com'],
  [42161, '0xa4b1', 'ETH', 'https://arb1.arbitrum.io/rpc', 'https://arbiscan.io'],
  [421614, '0x66eee', 'ETH', 'https://sepolia-rollup.arbitrum.io/rpc', 'https://sepolia.arbiscan.io'],
  [10, '0xa', 'ETH', 'https://mainnet.optimism.io', 'https://optimistic.etherscan.io'],
  [11155420, '0xaa37dc', 'ETH', 'https://sepolia.optimism.io', 'https://sepolia-optimism.etherscan.io'],
  [31337, '0x7a69', 'ETH', 'http://127.0.0.1:8545', null],
];

describe('chains config', () => {
  it('covers exactly the supported networks', () => {
    expect(Object.keys(chainConfigs)).toEqual(Object.keys(networkThemes));
    expect(expected.map(([id]) => String(id)).sort()).toEqual(Object.keys(networkThemes).sort());
  });

  it.each(expected)('has the right parameters for chain %i', (id, hexId, symbol, rpc, explorer) => {
    const params = getAddChainParameters(id);

    expect(params.chainId).toBe(hexId);
    expect(params.chainName).toBe(networkThemes[id].name);
    expect(params.nativeCurrency).toMatchObject({ symbol, decimals: 18 });
    expect(params.rpcUrls).toEqual([rpc]);
    expect(params.blockExplorerUrls).toEqual(explorer ? [explorer] : undefined);
    expect(getExplorerTxUrl(id, '0xabc')).toBe(explorer ? `${explorer}/tx/0xabc` : null);
  });

  it('has no explorer link for unknown chains', () => {
    expect(getExplorerTxUrl(999999, '0xabc')).toBeNull();
    expect(getExplorerTxUrl(null, '0xabc')).toBeNull();
  });
});
