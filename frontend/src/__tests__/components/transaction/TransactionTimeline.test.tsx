import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import TransactionTimeline from '../../../components/transaction/TransactionTimeline';

// The wallet is on mainnet: links must follow the transaction's chain instead
vi.mock('../../../contexts/Web3Context', () => ({
  useWeb3: () => ({ chainId: 1 }),
}));

const txHash = '0xabcdef1234567890';

const renderTimeline = (chainId: number | null) =>
  render(
    <TransactionTimeline
      chainId={chainId}
      currentStage="pending"
      events={[{ stage: 'pending', timestamp: Date.now(), message: 'Submitted', txHash }]}
    />
  );

describe('TransactionTimeline', () => {
  it.each([
    [1, 'https://etherscan.io'],
    [80002, 'https://amoy.polygonscan.com'],
    [421614, 'https://sepolia.arbiscan.io'],
  ])('links the hash to the explorer of chain %i', (chainId, explorer) => {
    renderTimeline(chainId);

    expect(screen.getByRole('link')).toHaveAttribute('href', `${explorer}/tx/${txHash}`);
  });

  it.each([31337, null])('shows the hash without a link on chain %s', (chainId) => {
    renderTimeline(chainId);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('0xabcd...7890')).toBeInTheDocument();
  });

  it('displays block details alongside the transaction link', () => {
    render(
      <TransactionTimeline
        chainId={1}
        currentStage="confirming"
        events={[{ stage: 'confirming', timestamp: Date.now(), message: 'Confirming', txHash, blockNumber: 1234 }]}
      />
    );

    expect(screen.getByRole('link')).toHaveAttribute('href', `https://etherscan.io/tx/${txHash}`);
    expect(screen.getByText('Block 1,234')).toBeInTheDocument();
  });

  it('keeps transaction details hidden in compact mode', () => {
    render(
      <TransactionTimeline
        chainId={1}
        currentStage="pending"
        compact
        events={[{ stage: 'pending', timestamp: Date.now(), message: 'Submitted', txHash, blockNumber: 1234 }]}
      />
    );

    expect(screen.getByText('Submitted')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByText('Block 1,234')).not.toBeInTheDocument();
  });

  it('shows block details without duplicating the event', () => {
    render(
      <TransactionTimeline
        chainId={1}
        currentStage="pending"
        events={[{ stage: 'pending', timestamp: Date.now(), message: 'Submitted', txHash, blockNumber: 123 }]}
      />
    );

    expect(screen.getByText('Submitted')).toBeInTheDocument();
    expect(screen.getByText('Block 123')).toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });
});
