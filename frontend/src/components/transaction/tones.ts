import type { GasPriceLevel, TransactionStage } from '../../types/transaction';

/** Theme-aware colours for the levels and stages defined in types/transaction. */
export const GAS_TONES: Record<GasPriceLevel['level'], string> = {
  low: 'var(--ok)',
  medium: 'var(--warn)',
  high: 'var(--err)',
  extreme: 'var(--extreme)',
};

export const STAGE_TONES: Record<TransactionStage, string> = {
  initiated: 'var(--ink-subtle)',
  pending: 'var(--warn)',
  confirming: 'var(--copper)',
  confirmed: 'var(--ok)',
  synced: 'var(--ok)',
  failed: 'var(--err)',
};
