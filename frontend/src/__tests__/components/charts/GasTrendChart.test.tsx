import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import GasTrendChart from '../../../components/charts/GasTrendChart';
import { useHistoricalGasPrice } from '../../../hooks/useGasPrice';

vi.mock('../../../hooks/useGasPrice', () => ({
  useHistoricalGasPrice: vi.fn(),
}));

describe('GasTrendChart', () => {
  it('shows real block numbers and prices without labeling them as samples', () => {
    vi.mocked(useHistoricalGasPrice).mockReturnValue({
      history: [{ blockNumber: 100, price: 10 }, { blockNumber: 101, price: 20 }],
      loading: false,
    });

    render(<GasTrendChart blocks={2} />);

    expect(useHistoricalGasPrice).toHaveBeenCalledWith(2);
    expect(screen.queryByText(/sample data/i)).not.toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Gas price by block' });
    expect(within(table).getByText('100')).toBeInTheDocument();
    expect(within(table).getByText('20.0')).toBeInTheDocument();
    fireEvent.focus(screen.getByRole('group', { name: /gas price over 2 blocks/i }));
    expect(screen.getByText('Block 101')).toBeInTheDocument();
  });

  it('shows an empty state when no history is available', () => {
    vi.mocked(useHistoricalGasPrice).mockReturnValue({ history: [], loading: false });

    render(<GasTrendChart />);

    expect(screen.getByText('No gas prices to show yet.')).toBeInTheDocument();
  });
});
