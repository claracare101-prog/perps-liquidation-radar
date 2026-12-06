import type { SnapshotPosition } from '../lib/snapshot';
import { fmtPct, fmtPrice, fmtUsdCompact, shortWallet } from '../lib/format';

function riskClass(distPct: number) {
  if (distPct < 1) return 'risk-critical';
  if (distPct < 5) return 'risk-high';
  if (distPct < 15) return 'risk-med';
  return 'risk-low';
}

function riskLabel(distPct: number) {
  if (distPct < 1) return 'AT RISK';
  if (distPct < 5) return 'CLOSE';
  if (distPct < 15) return 'WATCH';
  return 'SAFE';
}

export default function RadarPanel({
  positions,
  scannedAtWIB,
  accountsScanned,
  positionsFound,
  marketSlot,
}: {
  positions: SnapshotPosition[];
  scannedAtWIB: string;
  accountsScanned: number;
  positionsFound: number;
  marketSlot: string;
}) {
  const totalNotional = positions.reduce((s, p) => s + p.notional, 0);
  const atRisk = positions.filter((p) => p.distPct < 5).length;
  const atRiskNotional = positions.filter((p) => p.distPct < 5).reduce((s, p) => s + p.notional, 0);
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Liquidation radar — largest positions by notional</h2>
        <span className="panel-sub">
          {positions.length} shown · {fmtUsdCompact(totalNotional)} total · {atRisk} within 5% of
          liquidation ({fmtUsdCompact(atRiskNotional)})
        </span>
      </div>
      <p className="muted small">
        On-chain scan of {accountsScanned.toLocaleString()} Drift user accounts, {scannedAtWIB} ·{' '}
        {positionsFound.toLocaleString()} open positions ≥ $500 found. Liquidation price is an
        ESTIMATE (free collateral ÷ position size, Drift oracle prices). Market data slot{' '}
        {marketSlot}.
      </p>
      <table className="tbl">
        <thead>
          <tr>
            <th>#</th>
            <th>Wallet</th>
            <th>Market</th>
            <th>Side</th>
            <th className="r">Notional</th>
            <th className="r">Entry</th>
            <th className="r">Mark</th>
            <th className="r">uPnL</th>
            <th className="r">Liq. price (est.)</th>
            <th className="r">Distance</th>
            <th>Risk</th>
          </tr>
        </thead>
        <tbody>
          {positions.map((p, i) => (
            <tr key={`${p.wallet}-${p.market}-${i}`} className={p.distPct < 1 ? 'row-critical' : ''}>
              <td className="muted mono">{i + 1}</td>
              <td className="mono">{shortWallet(p.wallet)}</td>
              <td className="sym">{p.symbol.replace('-PERP', '')}</td>
              <td className={p.side === 'long' ? 'long' : 'short'}>{p.side.toUpperCase()}</td>
              <td className="r mono">{fmtUsdCompact(p.notional)}</td>
              <td className="r mono">{fmtPrice(p.entry)}</td>
              <td className="r mono">{fmtPrice(p.mark)}</td>
              <td className={`r mono ${p.pnl >= 0 ? 'long' : 'short'}`}>
                {p.pnl >= 0 ? '+' : ''}
                {fmtUsdCompact(p.pnl)}
              </td>
              <td className="r mono">{fmtPrice(p.liqEstimate)}</td>
              <td className="r mono">{fmtPct(p.distPct, 1)}</td>
              <td>
                <span className={`badge ${riskClass(p.distPct)}`}>{riskLabel(p.distPct)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="footnote">
        Distance = how far the mark price can move against the position before free collateral hits
        zero. A position marked AT RISK can be liquidated by a &lt;1% adverse move. Values are
        estimates from public on-chain data — not financial advice.
      </p>
    </section>
  );
}
