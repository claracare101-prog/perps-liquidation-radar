import type { PerpMarketRow } from '../lib/drift';
import { fmtPct, fmtPrice, fmtUsdCompact } from '../lib/format';

function fundingClass(f: number) {
  if (f > 0.05) return 'fund-hot';
  if (f > 0.01) return 'fund-warm';
  if (f < -0.05) return 'fund-cold';
  if (f < -0.01) return 'fund-cool';
  return 'fund-neutral';
}

export default function MarketsPanel({
  markets,
  loading,
  error,
}: {
  markets: PerpMarketRow[];
  loading: boolean;
  error: string | null;
}) {
  const top = markets.slice(0, 15);
  const totalOi = markets.reduce((s, m) => s + m.oiNotionalUsd, 0);
  const extreme = markets.filter((m) => Math.abs(m.fundingPctHr) > 0.05).length;
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Perp markets — funding &amp; open interest</h2>
        <span className="panel-sub">
          {markets.length} markets · total OI {fmtUsdCompact(totalOi)} · {extreme} extreme funding
        </span>
      </div>
      {loading && <p className="muted">Loading live markets from Solana RPC…</p>}
      {error && <p className="err">Live fetch failed ({error}). Showing snapshot markets below.</p>}
      <table className="tbl">
        <thead>
          <tr>
            <th>Market</th>
            <th className="r">Mark</th>
            <th className="r">Funding / hr</th>
            <th className="r">OI long</th>
            <th className="r">OI short</th>
            <th className="r">OI $</th>
            <th className="r">Vol 24h</th>
            <th className="r">Skew</th>
          </tr>
        </thead>
        <tbody>
          {top.map((m) => {
            const skew = ((m.oiLong + m.oiShort) / (Math.abs(m.oiLong) + Math.abs(m.oiShort) || 1)) * 100;
            return (
              <tr key={m.marketIndex}>
                <td className="sym">{m.symbol.replace('-PERP', '')}</td>
                <td className="r mono">{fmtPrice(m.mark)}</td>
                <td className={`r mono ${fundingClass(m.fundingPctHr)}`}>{fmtPct(m.fundingPctHr, 4)}</td>
                <td className="r mono long">{fmtUsdCompact(m.oiLong * m.mark)}</td>
                <td className="r mono short">{fmtUsdCompact(Math.abs(m.oiShort) * m.mark)}</td>
                <td className="r mono">{fmtUsdCompact(m.oiNotionalUsd)}</td>
                <td className="r mono">{fmtUsdCompact(m.volume24hUsd)}</td>
                <td className={`r mono ${skew > 5 ? 'long' : skew < -5 ? 'short' : ''}`}>
                  {skew >= 0 ? '+' : ''}
                  {skew.toFixed(0)}% long
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="footnote">
        Funding = last hourly funding rate from Drift (positive = longs pay shorts). Skew = net
        long share of open interest. Prices are Drift on-chain oracle/mark prices.
      </p>
    </section>
  );
}
