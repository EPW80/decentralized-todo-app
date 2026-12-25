import React, { useState, useEffect, useRef } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { blockchainService } from '../services/blockchain';
import { useNetworkTheme } from '../hooks/useNetworkTheme';
import NetworkSwitcher from './NetworkSwitcher';
import CopyButton from './CopyButton';
import Tooltip from './Tooltip';
import Modal from './ui/Modal';
import { AlertIcon, LogoutIcon, SyncIcon } from './ui/Icons';

interface WalletConnectProps {
  /**
   * The page can hold more than one of these (header, hero, menu). Only the
   * header's copy reports connection errors, so one failure opens one dialog.
   */
  showErrors?: boolean;
}

const WalletConnect: React.FC<WalletConnectProps> = ({ showErrors = true }) => {
  const { address, chainId, isConnecting, isConnected, error, connect, disconnect } = useWeb3();
  const [showError, setShowError] = useState(false);
  const [showNetworkSwitcher, setShowNetworkSwitcher] = useState(false);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const logoutRevertTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const networkTheme = useNetworkTheme();
  const isMetaMaskInstalled = typeof window !== 'undefined' && typeof window.ethereum !== 'undefined';

  useEffect(() => {
    if (error) {
      setShowError(true);
    }
  }, [error]);

  // Clear the logout confirm revert timer on unmount
  useEffect(() => {
    return () => {
      if (logoutRevertTimer.current) {
        clearTimeout(logoutRevertTimer.current);
      }
    };
  }, []);

  const cancelLogoutConfirm = () => {
    if (logoutRevertTimer.current) {
      clearTimeout(logoutRevertTimer.current);
      logoutRevertTimer.current = null;
    }
    setConfirmingLogout(false);
  };

  // Two-click confirm: first click arms the button, second click logs out.
  // Auto-reverts after 4s or on blur to guard against accidental logout.
  const handleLogoutClick = () => {
    if (confirmingLogout) {
      cancelLogoutConfirm();
      disconnect();
      return;
    }
    setConfirmingLogout(true);
    logoutRevertTimer.current = setTimeout(() => {
      logoutRevertTimer.current = null;
      setConfirmingLogout(false);
    }, 4000);
  };

  const formatAddress = (addr: string) => {
    return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`;
  };

  const getNetworkName = (id: number) => {
    const networks: Record<number, string> = {
      1: 'Ethereum Mainnet',
      31337: 'Localhost',
      11155111: 'Sepolia',
      80002: 'Polygon Amoy',
      421614: 'Arbitrum Sepolia',
      11155420: 'Optimism Sepolia',
    };
    return networks[id] || `Chain ${id}`;
  };

  const isSupported = chainId ? blockchainService.isSupportedNetwork(chainId) : false;

  return (
    <>
      {showNetworkSwitcher && <NetworkSwitcher onClose={() => setShowNetworkSwitcher(false)} />}

      {showErrors && error && showError && (
        <Modal
          title="Connection Error"
          onClose={() => setShowError(false)}
          width="max-w-md"
          footer={
            <div className="flex justify-end">
              <button type="button" onClick={() => setShowError(false)} className="btn btn-foil">
                Got it
              </button>
            </div>
          }
        >
          <p className="flex items-start gap-3 [overflow-wrap:anywhere]">
            <AlertIcon size={22} className="mt-0.5 flex-none text-err" />
            {error}
          </p>
        </Modal>
      )}

      {!isConnected ? (
        !isMetaMaskInstalled ? (
          <a
            href="https://metamask.io/download/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-foil"
          >
            Install MetaMask
          </a>
        ) : (
          <button type="button" onClick={connect} disabled={isConnecting} className="btn btn-foil">
            {isConnecting ? 'Connecting...' : 'Connect Wallet'}
          </button>
        )
      ) : (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <button
            type="button"
            onClick={() => setShowNetworkSwitcher(true)}
            className="inline-flex min-h-11 items-center gap-2.5 rounded-full border border-rule-strong px-4 transition-colors hover:border-copper"
            title={isSupported ? 'Switch network' : 'The task contract is not on this network. Switch network'}
          >
            <span className="lamp" style={{ color: networkTheme.primaryColor }} />
            <span className="label">{chainId && getNetworkName(chainId)}</span>
            {isSupported || !chainId ? (
              <SyncIcon size={16} className="text-ink-subtle" />
            ) : (
              <AlertIcon size={17} className="text-warn" />
            )}
          </button>

          <Tooltip content={<span className="font-mono text-xs">{address}</span>} position="bottom" delay={200}>
            <CopyButton
              text={address || ''}
              displayText={address ? formatAddress(address) : undefined}
              variant="both"
              className="min-h-11 text-base"
            />
          </Tooltip>

          <button
            type="button"
            onClick={handleLogoutClick}
            onBlur={cancelLogoutConfirm}
            data-testid="logout-button"
            className={`btn btn-sm ${confirmingLogout ? 'btn-danger' : 'btn-ghost'}`}
            title={confirmingLogout ? 'Confirm logout' : 'Logout & disconnect wallet'}
            aria-label={confirmingLogout ? 'Confirm logout' : 'Logout & disconnect wallet'}
          >
            <LogoutIcon size={16} />
            <span>{confirmingLogout ? 'Confirm logout?' : 'Logout'}</span>
          </button>
        </div>
      )}
    </>
  );
};

export default WalletConnect;
