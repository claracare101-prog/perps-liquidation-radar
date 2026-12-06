import { useState } from 'react';
import { fetchUserPositions, type PerpMarketRow, type WatchResult } from '../lib/drift';
import { fmtPrice, fmtUsd, fmtUsdCompact, shortWallet } from '../lib/format';

export default function WatchlistPanel({
  marketsByIndex,
}: {
  marketsByIndex: Map<number, PerpMarketRow>;
}) {
  const [addr, setAddr] = useState('');
  const [result, setResult] = useState<WatchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [watched, setWatched] = useState<string[]>([]);

  async function lookup(a: string) {
    const address = a.trim();
    if (!address) return;
    setLoading(true);
    setError(null);
    try {
      const r = await fetchUserPositions(address, marketsByIndex);
      setResult(r);
      if (!watched.includes(address)) setWatched([...watched, address]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'fetch failed');
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Wallet watchlist — check any wallet</h2>
        <span className="panel-sub">read-only · no wallet connection · no transactions</span>
      </div>
      <form
        className="watch-form"
        onSubmit={(e) => {
          e.preventDefault();
          lookup(addr);
        }}
      >
        <input
          value={addr}
          onChange={(e) => setAddr(e.target.value)}
          placeholder="Paste a Solana wallet address…"
          spellCheck={false}
          autoComplete="off"
        />
        <button type="submit" disabled={loading || marketsByIndex.size === 0}>
          {loading ? 'Checking…' : 'Check positions'}
        </button>
      </form>
      {watched.length > 0 && (
        <div className="chips">
          {watched.map((w) => (
            <button key={w} className="chip" onClick={() => { setAddr(w); lookup(w); }}>
              {shortWallet(w)}
            </button>
          ))}
        </div>
      )}
      {error && <p className="err">Could not load that wallet: {error}</p>}
      {result && (
        <div>
          <p className="muted">
            <span className="mono">{shortWallet(result.wallet)}</span> ·{' '}
            {result.positions.length} open perp position(s) · total notional{' '}
            {fmtUsdCompact(result.totalNotional)} · total uPnL{' '}
            <span className={result.totalPnl >= 0 ? 'long' : 'short'}>
              {fmtUsdCompact(result.totalPnl)}
            </span>{' '}
            · collateral (est.) {fmtUsd(result.collateralEst)}
          </p>
          {result.positions.length === 0 ? (
            <p className="muted">No open perp positions on Drift for this wallet.</p>
          ) : (
            <table className="tbl">
              <thead>
                <tr>
                  <th>Market</th>
                  <th>Side</th>
                  <th className="r">Size</th>
                  <th className="r">Entry</th>
                  <th className="r">Mark</th>
                  <th className="r">uPnL</th>
                  <th className="r">Liq. price (est.)</th>
                  <th className="r">Distance</th>
                </tr>
              </thead>
              <tbody>
                {result.positions.map((p) => (
                  <tr key={p.market}>
                    <td className="sym">{p.symbol.replace('-PERP', '')}</td>
                    <td className={p.side === 'long' ? 'long' : 'short'}>{p.side.toUpperCase()}</td>
                    <td className="r mono">
                      {p.base.toLocaleString('en-US', { maximumFractionDigits: 2 })} (
                      {fmtUsdCompact(p.notional)})
                    </td>
                    <td className="r mono">{fmtPrice(p.entry)}</td>
                    <td className="r mono">{fmtPrice(p.mark)}</td>
                    <td className={`r mono ${p.pnl >= 0 ? 'long' : 'short'}`}>
                      {p.pnl >= 0 ? '+' : ''}
                      {fmtUsdCompact(p.pnl)}
                    </td>
                    <td className="r mono">{fmtPrice(p.liqEstimate)}</td>
                    <td className="r mono">{p.distPct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      <p className="footnote">
        Positions are fetched live from the Drift program on Solana mainnet. Liquidation prices are
        estimates (same simplified formula as the radar). PerpWatch never asks you to connect a
        wallet or sign anything.
      </p>
    </section>
  );
}
