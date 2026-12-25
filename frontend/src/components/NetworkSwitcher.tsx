import React, { useState } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { networkThemes } from '../config/networkThemes';
import { getAddChainParameters } from '../config/chains';
import Modal from './ui/Modal';
import { AlertIcon, CheckIcon } from './ui/Icons';
import { toErrorMessage, isErrorWithCode } from '../types/error';

interface NetworkSwitcherProps {
  onClose?: () => void;
}

const noop = () => {};

const NetworkSwitcher: React.FC<NetworkSwitcherProps> = ({ onClose }) => {
  const { chainId } = useWeb3();
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supportedNetworks: Array<{
    chainId: number;
    hexChainId: string;
    rpcUrls: string[];
    nativeCurrency: { name: string; symbol: string; decimals: number };
    blockExplorerUrls?: string[];
  }> = [
    {
      chainId: 1,
      hexChainId: '0x1',
      rpcUrls: ['https://ethereum-rpc.publicnode.com'],
      nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
      blockExplorerUrls: ['https://etherscan.io'],
    },
    {
      chainId: 11155111,
      hexChainId: '0xaa36a7',
      rpcUrls: ['https://ethereum-sepolia-rpc.publicnode.com'],
      nativeCurrency: { name: 'Sepolia Ether', symbol: 'ETH', decimals: 18 },
      blockExplorerUrls: ['https://sepolia.etherscan.io'],
    },
    {
      chainId: 137,
      hexChainId: '0x89',
      rpcUrls: ['https://polygon-bor-rpc.publicnode.com'],
      nativeCurrency: { name: 'POL', symbol: 'POL', decimals: 18 },
      blockExplorerUrls: ['https://polygonscan.com'],
    },
    {
      chainId: 80002,
      hexChainId: '0x13882',
      rpcUrls: ['https://rpc-amoy.polygon.technology'],
      nativeCurrency: { name: 'POL', symbol: 'POL', decimals: 18 },
      blockExplorerUrls: ['https://amoy.polygonscan.com'],
    },
    {
      chainId: 42161,
      hexChainId: '0xa4b1',
      rpcUrls: ['https://arb1.arbitrum.io/rpc'],
      nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
      blockExplorerUrls: ['https://arbiscan.io'],
    },
    {
      chainId: 421614,
      hexChainId: '0x66eee',
      rpcUrls: ['https://sepolia-rollup.arbitrum.io/rpc'],
      nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
      blockExplorerUrls: ['https://sepolia.arbiscan.io'],
    },
    {
      chainId: 10,
      hexChainId: '0xa',
      rpcUrls: ['https://mainnet.optimism.io'],
      nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
      blockExplorerUrls: ['https://optimistic.etherscan.io'],
    },
    {
      chainId: 11155420,
      hexChainId: '0xaa37dc',
      rpcUrls: ['https://sepolia.optimism.io'],
      nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
      blockExplorerUrls: ['https://sepolia-optimism.etherscan.io'],
    },
    {
      chainId: 31337,
      hexChainId: '0x7a69',
      rpcUrls: ['http://127.0.0.1:8545'],
      nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    },
  ];

  const switchNetwork = async (targetChainId: number, hexChainId: string) => {
    if (!window.ethereum) {
      setError('MetaMask is not installed');
      return;
    }

    if (chainId === targetChainId) {
      return; // Already on this network
    }

    setSwitching(true);
    setError(null);

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: hexChainId }],
      });

      onClose?.();
    } catch (err: unknown) {
      console.error('Failed to switch network:', err);

      // If the chain hasn't been added to MetaMask
      if (isErrorWithCode(err) && err.code === 4902) {
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [getAddChainParameters(targetChainId)],
          });
          await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: hexChainId }],
          });
          onClose?.();
        } catch (addError: unknown) {
          setError(`Failed to add network: ${toErrorMessage(addError)}`);
        }
      } else if (isErrorWithCode(err) && err.code === 4001) {
        setError('Network switch rejected');
      } else {
        setError(`Failed to switch network: ${toErrorMessage(err)}`);
      }
    } finally {
      setSwitching(false);
    }
  };

  return (
    <Modal title="Switch Network" onClose={onClose ?? noop} width="max-w-xl">
      {error && (
        <p role="alert" className="notice mb-4 text-err">
          <AlertIcon />
          <span>{error}</span>
        </p>
      )}

      <div className="label flex justify-between border-b border-rule-strong pb-2 text-ink-subtle">
        <span>Network</span>
        <span>Chain ID</span>
      </div>
      <ul className="divide-y divide-rule">
        {supportedNetworks.map((network) => {
          const theme = networkThemes[network.chainId];
          const isActive = chainId === network.chainId;

          return (
            <li key={network.chainId}>
              <button
                type="button"
                onClick={() => switchNetwork(network.chainId, network.hexChainId)}
                disabled={switching || isActive}
                aria-current={isActive || undefined}
                className={`group flex min-h-12 w-full items-center gap-3 px-2 text-left transition-colors ${
                  isActive ? 'bg-[color-mix(in_srgb,var(--metal)_20%,transparent)]' : 'enabled:hover:text-copper'
                }`}
              >
                <span className="lamp mx-1" style={{ color: theme.primaryColor }} />
                <span className="font-medium">{theme.name}</span>
                {isActive && <CheckIcon size={17} className="text-copper" />}
                <span className="leader" />
                <span className="font-mono text-sm text-ink-muted">{network.chainId}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <p className="mt-5 text-sm text-ink-muted">
        {switching
          ? 'Approve the switch in your wallet.'
          : 'Your wallet will ask you to approve the switch. New tasks are written to the network you choose.'}
      </p>
      {switching && <div className="seal-line mt-3" />}
    </Modal>
  );
};

export default NetworkSwitcher;
