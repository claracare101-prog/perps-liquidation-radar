# PerpWatch — Solana Perp Liquidation Radar

**Who gets liquidated, at what price — live from Drift on Solana mainnet.**

Built 6–8 Dec 2026 for the [Solana Perps and Prediction Markets Hackathon](https://hackathons.solana.com/hackathons/perps-and-prediction-markets) ($51,000 — main track $50,000, 1st $9,900). Read-only by design: no wallet connection, no trading, no transactions.

## What it does

1. **Perp markets — funding & open interest.** Live funding rate, OI long/short, skew, volume for all active Drift perp markets (86), fetched at runtime from a public Solana RPC. Auto-refreshes every 60s.
2. **Liquidation radar.** The largest open perp positions by notional, from a full on-chain scan of **206,984 Drift user accounts** (2,308 positions ≥ $500 found). Each row shows entry, mark, unrealized PnL, estimated liquidation price and distance-to-liquidation, with AT RISK / CLOSE / WATCH / SAFE badges.
3. **Wallet watchlist.** Paste any Solana address — PerpWatch fetches that wallet's live Drift positions and estimates liquidation prices. No connect, no signing.
4. **What-if cascade calculator.** Pick a market and a price drop — see which longs would liquidate in wave 1, the estimated extra slippage, and the second wave.

## How the data works (honest labels)

- **Prices are Drift's own oracle/mark prices**, fetched on-chain. They are self-consistent by construction. PerpWatch never mixes CoinGecko prices into liquidation math.
- **Liquidation prices are ESTIMATES** (simplified: free collateral ÷ position size, maintenance margin from the market). They are not exact — Drift's real liquidation engine uses full margin accounting.
- **The radar is a snapshot**, scanned 6 Dec 2026 08:03 WIB (chain slot 477,989,139), shipped as `public/radar_snapshot.json`. The markets panel is live on every load. In environments where the public RPC serves stale data, the app says so (slot shown in the header).
- **Scan method:** chunked `getProgramAccounts` (256 chunks by authority first byte, 1,200-byte slices), manual account parsing validated 30/30 against the SDK decoder. Full method in `SPIKE-REPORT.md`.

## Run it

```bash
cd perpwatch
npm install
npm run dev      # local dev
npm run build    # production build -> dist/
```

Deploy `dist/` to any static host (Cloudflare Pages recommended).

## Tech

Vite + React + TypeScript. Data: `@solana/web3.js` + `@drift-labs/sdk@2.156.0` (stable — **do not use the 2.163 beta**, its account decoder is broken against on-chain data). No backend, no keys, no funds.

## What was built during the hackathon (6–8 Dec 2026)

Everything in this repo: spike probes, the account scanner, the snapshot, and the full dashboard UI. Open-source components: Drift SDK, Solana web3.js, Vite, React. No prior project code was reused.
