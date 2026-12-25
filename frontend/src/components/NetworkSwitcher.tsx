import React, { useState } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { networkThemes } from '../config/networkThemes';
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

  const supportedNetworks = [
    { chainId: 1, hexChainId: '0x1' },
    { chainId: 11155111, hexChainId: '0xaa36a7' },
    { chainId: 137, hexChainId: '0x89' },
    { chainId: 80002, hexChainId: '0x13882' },
    { chainId: 42161, hexChainId: '0xa4b1' },
    { chainId: 421614, hexChainId: '0x66eee' },
    { chainId: 10, hexChainId: '0xa' },
    { chainId: 11155420, hexChainId: '0xaa37dc' },
    { chainId: 31337, hexChainId: '0x7a69' },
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

      if (onClose) {
        setTimeout(onClose, 500);
      }
    } catch (err: unknown) {
      console.error('Failed to switch network:', err);

      // If the chain hasn't been added to MetaMask
      if (isErrorWithCode(err) && err.code === 4902) {
        try {
          const theme = networkThemes[targetChainId];
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: hexChainId,
                chainName: theme.name,
                nativeCurrency: {
                  name: 'ETH',
                  symbol: 'ETH',
                  decimals: 18,
                },
                rpcUrls: ['https://rpc.ankr.com/eth'], // You should configure proper RPC URLs
              },
            ],
          });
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
