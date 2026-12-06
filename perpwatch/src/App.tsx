import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchPerpMarkets, type PerpMarketRow } from './lib/drift';
import { loadSnapshot, type RadarSnapshot } from './lib/snapshot';
import MarketsPanel from './components/MarketsPanel';
import RadarPanel from './components/RadarPanel';
import WatchlistPanel from './components/WatchlistPanel';
import CascadePanel from './components/CascadePanel';

export default function App() {
  const [markets, setMarkets] = useState<PerpMarketRow[]>([]);
  const [marketsLoading, setMarketsLoading] = useState(true);
  const [marketsError, setMarketsError] = useState<string | null>(null);
  const [chainSlot, setChainSlot] = useState<number | null>(null);
  const [snapshot, setSnapshot] = useState<RadarSnapshot | null>(null);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const loadMarkets = useCallback(async () => {
    setMarketsLoading(true);
    try {
      const { markets: m, slot } = await fetchPerpMarkets();
      setMarkets(m);
      setChainSlot(slot);
      setMarketsError(null);
      setLastRefresh(new Date());
    } catch (e) {
      setMarketsError(e instanceof Error ? e.message : 'fetch failed');
    } finally {
      setMarketsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSnapshot()
      .then(setSnapshot)
      .catch((e) => setSnapshotError(e instanceof Error ? e.message : 'snapshot load failed'));
    loadMarkets();
    const id = setInterval(loadMarkets, 60000);
    return () => clearInterval(id);
  }, [loadMarkets]);

  const marketsByIndex = useMemo(() => {
    const map = new Map<number, PerpMarketRow>();
    for (const m of markets) map.set(m.marketIndex, m);
    return map;
  }, [markets]);

  // Fallback market rows from the snapshot if live fetch failed (so watchlist still works).
  const effectiveMarkets = useMemo(() => {
    if (markets.length > 0) return markets;
    if (!snapshot) return [];
    return Object.entries(snapshot.markets).map(([idx, m]) => ({
      marketIndex: Number(idx),
      symbol: m.symbol,
      mark: m.mark,
      oracle: m.mark,
      fundingPctHr: m.fundingPctHr,
      oiLong: 0,
      oiShort: 0,
      oiNotionalUsd: 0,
      volume24hUsd: 0,
      mmr: m.mmr,
      imr: m.imr,
      slot: snapshot.marketSlot,
      status: 'active',
    }));
  }, [markets, snapshot]);

  const effectiveByIndex = useMemo(() => {
    const map = new Map<number, PerpMarketRow>();
    for (const m of effectiveMarkets) map.set(m.marketIndex, m);
    return map;
  }, [effectiveMarkets]);

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>
            PerpWatch <span className="tag">Solana perp liquidation radar</span>
          </h1>
          <p className="subtitle">
            Who gets liquidated, at what price — live from Drift on Solana mainnet. No wallet
            connection, no trading, read-only.
          </p>
        </div>
        <div className="header-status">
          <span className={`dot ${marketsError ? 'dot-bad' : 'dot-ok'}`} />
          <span>{marketsError ? 'live feed down — snapshot mode' : 'live feed connected'}</span>
          {chainSlot && <span className="mono">slot {chainSlot.toLocaleString()}</span>}
          {lastRefresh && (
            <span className="muted">updated {lastRefresh.toLocaleTimeString()}</span>
          )}
          <button className="refresh-btn" onClick={loadMarkets}>
            Refresh
          </button>
        </div>
      </header>

      {snapshotError && <p className="err">Radar snapshot failed to load: {snapshotError}</p>}

      <main>
        <MarketsPanel markets={effectiveMarkets} loading={marketsLoading} error={marketsError} />
        {snapshot && (
          <RadarPanel
            positions={snapshot.top}
            scannedAtWIB={snapshot.scannedAtWIB}
            accountsScanned={snapshot.accountsScanned}
            positionsFound={snapshot.positionsFound}
            marketSlot={snapshot.marketSlot}
          />
        )}
        <WatchlistPanel marketsByIndex={marketsByIndex.size > 0 ? marketsByIndex : effectiveByIndex} />
        {snapshot && <CascadePanel positions={snapshot.top} />}
      </main>

      <footer className="footer">
        <p>
          PerpWatch — built 6–8 Dec 2026 for the Solana Perps &amp; Prediction Markets Hackathon.
          Data: Drift program on Solana mainnet via public RPC + a full on-chain scan of{' '}
          {snapshot?.accountsScanned.toLocaleString() ?? '206,984'} user accounts (
          {snapshot?.scannedAtWIB ?? ''}). Prices are Drift oracle/mark prices. Liquidation prices
          are estimates, not financial advice. Never connect a wallet here — PerpWatch is read-only
          by design.
        </p>
      </footer>
    </div>
  );
}
