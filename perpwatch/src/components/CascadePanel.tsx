import { useMemo, useState } from 'react';
import type { SnapshotPosition } from '../lib/snapshot';
import { fmtPrice, fmtUsdCompact } from '../lib/format';

const FOCUS = ['SOL-PERP', 'BTC-PERP', 'ETH-PERP'];

export default function CascadePanel({ positions }: { positions: SnapshotPosition[] }) {
  const [drop, setDrop] = useState(5); // % price drop for longs (rise for shorts uses same magnitude)
  const [market, setMarket] = useState('SOL-PERP');

  const result = useMemo(() => {
    const inMarket = positions.filter((p) => p.symbol === market);
    const mark = inMarket[0]?.mark ?? 0;
    const newPrice = mark * (1 - drop / 100);
    // Longs liquidate when price falls to liqEstimate; shorts when price rises — for a DROP
    // scenario only longs are at risk. (A separate "rally" toggle would flip this.)
    const liquidated = inMarket.filter((p) => p.side === 'long' && p.liqEstimate >= newPrice);
    const liqNotional = liquidated.reduce((s, p) => s + p.notional, 0);
    const totalNotional = inMarket.reduce((s, p) => s + p.notional, 0);
    // Cascade estimate: liquidations push price further; each $1M liquidated ≈ 0.02% extra
    // slippage on a thin book (rough heuristic, labelled as such).
    const extraDropPct = (liqNotional / 1e6) * 0.02;
    const secondWave = inMarket.filter(
      (p) =>
        p.side === 'long' &&
        p.liqEstimate < newPrice &&
        p.liqEstimate >= mark * (1 - (drop + extraDropPct) / 100),
    );
    return {
      mark,
      newPrice,
      inMarket: inMarket.length,
      liquidated,
      liqNotional,
      totalNotional,
      extraDropPct,
      secondWave,
      secondWaveNotional: secondWave.reduce((s, p) => s + p.notional, 0),
    };
  }, [positions, drop, market]);

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>What-if cascade calculator</h2>
        <span className="panel-sub">from the radar snapshot — top-200 positions only</span>
      </div>
      <div className="calc-controls">
        <label>
          Market
          <select value={market} onChange={(e) => setMarket(e.target.value)}>
            {FOCUS.map((m) => (
              <option key={m} value={m}>
                {m.replace('-PERP', '')}
              </option>
            ))}
          </select>
        </label>
        <label>
          Price drop: <strong>{drop}%</strong>
          <input
            type="range"
            min={1}
            max={30}
            value={drop}
            onChange={(e) => setDrop(Number(e.target.value))}
          />
        </label>
      </div>
      <div className="calc-grid">
        <div className="calc-stat">
          <span className="calc-label">Mark now</span>
          <span className="calc-value mono">{fmtPrice(result.mark)}</span>
        </div>
        <div className="calc-stat">
          <span className="calc-label">Price after −{drop}%</span>
          <span className="calc-value mono">{fmtPrice(result.newPrice)}</span>
        </div>
        <div className="calc-stat">
          <span className="calc-label">Longs liquidated (wave 1)</span>
          <span className="calc-value mono">
            {result.liquidated.length} · {fmtUsdCompact(result.liqNotional)}
          </span>
        </div>
        <div className="calc-stat">
          <span className="calc-label">Est. extra slippage</span>
          <span className="calc-value mono">−{result.extraDropPct.toFixed(2)}%</span>
        </div>
        <div className="calc-stat">
          <span className="calc-label">Second wave (from slippage)</span>
          <span className="calc-value mono">
            {result.secondWave.length} · {fmtUsdCompact(result.secondWaveNotional)}
          </span>
        </div>
        <div className="calc-stat">
          <span className="calc-label">Share of {market.replace('-PERP', '')} top-200 notional</span>
          <span className="calc-value mono">
            {result.totalNotional > 0
              ? ((result.liqNotional / result.totalNotional) * 100).toFixed(1)
              : '0'}
            %
          </span>
        </div>
      </div>
      {result.liquidated.length > 0 && (
        <table className="tbl">
          <thead>
            <tr>
              <th>Wallet</th>
              <th className="r">Notional</th>
              <th className="r">Entry</th>
              <th className="r">Liq. price (est.)</th>
              <th className="r">Distance</th>
            </tr>
          </thead>
          <tbody>
            {result.liquidated.slice(0, 10).map((p, i) => (
              <tr key={i}>
                <td className="mono">
                  {p.wallet.slice(0, 6)}…{p.wallet.slice(-4)}
                </td>
                <td className="r mono">{fmtUsdCompact(p.notional)}</td>
                <td className="r mono">{fmtPrice(p.entry)}</td>
                <td className="r mono">{fmtPrice(p.liqEstimate)}</td>
                <td className="r mono">{p.distPct.toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="footnote">
        Heuristic only: wave 1 = longs whose estimated liquidation price is above the post-drop
        price. Extra slippage assumes each $1M of forced selling moves the price ~0.02% (thin-book
        estimate). Real cascades also depend on order-book depth and keeper speed. Snapshot covers
        the top 200 positions by notional — the true cascade is larger.
      </p>
    </section>
  );
}
