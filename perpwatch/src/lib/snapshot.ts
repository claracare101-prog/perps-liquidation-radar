// Types for the on-chain scan snapshot (produced by build/scan/scan_users.mjs).
export interface SnapshotPosition {
  wallet: string;
  market: number;
  symbol: string;
  side: 'long' | 'short';
  base: number;
  entry: number;
  mark: number;
  notional: number;
  pnl: number;
  quoteEntry: number;
  liqEstimate: number;
  distPct: number;
  collateralEst: number;
}

export interface RadarSnapshot {
  scannedAt: string;
  scannedAtWIB: string;
  chainSlot: number;
  marketSlot: string;
  accountsScanned: number;
  positionsFound: number;
  note: string;
  markets: Record<string, { symbol: string; mark: number; fundingPctHr: number; mmr: number; imr: number }>;
  top: SnapshotPosition[];
}

export async function loadSnapshot(): Promise<RadarSnapshot> {
  const r = await fetch('/radar_snapshot.json');
  if (!r.ok) throw new Error('snapshot not found');
  return (await r.json()) as RadarSnapshot;
}
