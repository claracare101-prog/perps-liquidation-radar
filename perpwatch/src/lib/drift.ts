// PerpWatch data layer — reads Drift on-chain data directly from a public Solana RPC.
// All prices are Drift's own oracle/mark prices (self-consistent). No CoinGecko mixing
// in liquidation math. SDK: @drift-labs/sdk@2.156.0 (stable — beta 2.163 is broken).
import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import { DriftClient, Wallet } from '@drift-labs/sdk';
import { Buffer } from 'buffer';

if (typeof window !== 'undefined') {
  (window as unknown as { Buffer: typeof Buffer }).Buffer = Buffer;
}

export const RPC_URL = 'https://api.mainnet-beta.solana.com';

export interface PerpMarketRow {
  marketIndex: number;
  symbol: string;
  mark: number;
  oracle: number;
  fundingPctHr: number;
  oiLong: number; // base units
  oiShort: number; // base units (negative)
  oiNotionalUsd: number;
  volume24hUsd: number;
  mmr: number; // maintenance margin ratio (fraction)
  imr: number;
  slot: string;
  status: string;
}

export interface WatchPosition {
  market: number;
  symbol: string;
  side: 'long' | 'short';
  base: number;
  entry: number;
  mark: number;
  notional: number;
  pnl: number;
  liqEstimate: number;
  distPct: number;
}

let client: DriftClient | null = null;
let connection: Connection | null = null;

export function getConnection(): Connection {
  if (!connection) connection = new Connection(RPC_URL, 'confirmed');
  return connection;
}

export function getDrift(): DriftClient {
  if (!client) {
    client = new DriftClient({
      connection: getConnection(),
      wallet: new Wallet(Keypair.generate()),
      env: 'mainnet-beta',
    });
  }
  return client;
}

export async function fetchPerpMarkets(): Promise<{ markets: PerpMarketRow[]; slot: number }> {
  const conn = getConnection();
  const drift = getDrift();
  const [all, slot] = await Promise.all([
    drift.program.account.perpMarket.all(),
    conn.getSlot(),
  ]);
  const markets: PerpMarketRow[] = all
    .map(({ account }) => {
      const m = account as unknown as {
        name: number[];
        marketIndex: number;
        marginRatioMaintenance: number;
        marginRatioInitial: number;
        status: { active?: object };
        amm: Record<string, { toString(): string }>;
      };
      const symbol = Buffer.from(m.name).toString('utf8').replace(/\0/g, '').trim();
      const mark = Number(m.amm.lastMarkPriceTwap.toString()) / 1e6;
      const oracle = Number(m.amm.lastOracleNormalisedPrice.toString()) / 1e6;
      const oiLong = Number(m.amm.baseAssetAmountLong.toString()) / 1e9;
      const oiShort = Number(m.amm.baseAssetAmountShort.toString()) / 1e9;
      return {
        marketIndex: m.marketIndex,
        symbol,
        mark,
        oracle,
        fundingPctHr: (Number(m.amm.lastFundingRate.toString()) / 1e9) * 100,
        oiLong,
        oiShort,
        oiNotionalUsd: (Math.abs(oiLong) + Math.abs(oiShort)) * mark,
        volume24hUsd: Number(m.amm.volume24H.toString()) / 1e6,
        mmr: Number(m.marginRatioMaintenance) / 10000,
        imr: Number(m.marginRatioInitial) / 10000,
        slot: m.amm.lastUpdateSlot.toString(),
        status: m.status?.active ? 'active' : 'other',
      };
    })
    .filter((m) => m.mark > 0 && m.status === 'active')
    .sort((a, b) => b.oiNotionalUsd - a.oiNotionalUsd);
  return { markets, slot };
}

export interface WatchResult {
  wallet: string;
  positions: WatchPosition[];
  totalNotional: number;
  totalPnl: number;
  collateralEst: number;
}

export async function fetchUserPositions(
  walletAddress: string,
  marketsByIndex: Map<number, PerpMarketRow>,
): Promise<WatchResult> {
  const drift = getDrift();
  const pubkey = new PublicKey(walletAddress.trim());
  const u = (await drift.program.account.user.fetch(pubkey)) as unknown as {
    perpPositions: Array<{
      baseAssetAmount: { isZero(): boolean; toString(): string };
      quoteEntryAmount: { toString(): string };
      marketIndex: number;
    }>;
    spotPositions: Array<{
      scaledBalance: { toString(): string };
      marketIndex: number;
    }>;
  };
  const positions: WatchPosition[] = [];
  let totalNotional = 0;
  let totalPnl = 0;
  for (const p of u.perpPositions || []) {
    if (p.baseAssetAmount.isZero()) continue;
    const mk = marketsByIndex.get(p.marketIndex);
    if (!mk) continue;
    const base = Number(p.baseAssetAmount.toString()) / 1e9;
    const entry = Math.abs(Number(p.quoteEntryAmount.toString()) / 1e6 / base);
    const notional = Math.abs(base) * mk.mark;
    const pnl = (mk.mark - entry) * base;
    totalNotional += notional;
    totalPnl += pnl;
    // Simplified liquidation estimate (same formula as the snapshot scan):
    // free collateral ≈ collateral + pnl − initial margin; price can move freeColl/|base| against the position.
    positions.push({
      market: p.marketIndex,
      symbol: mk.symbol,
      side: base > 0 ? 'long' : 'short',
      base,
      entry,
      mark: mk.mark,
      notional,
      pnl,
      liqEstimate: 0, // filled below once collateral is known
      distPct: 0,
    });
  }
  // Collateral estimate: spot deposits valued at ~token amount (scaledBalance/1e9, interest≈1).
  // Only USDC/USDT/SOL/BTC/ETH priced via Drift oracle marks where available; USDC/USDT = $1.
  let collateralEst = 0;
  const spotPrice: Record<string, number> = { USDC: 1, USDT: 1 };
  for (const mk of marketsByIndex.values()) {
    const base = mk.symbol.replace('-PERP', '');
    if (['SOL', 'BTC', 'ETH'].includes(base)) spotPrice[base] = mk.mark;
  }
  // Spot market names come from the user account's spot positions marketIndex — map via Drift spot markets is
  // expensive here; approximate: deposits are mostly USDC. We read scaledBalance raw and value USDC-like
  // deposits at $1 when the spot market is index 0 (USDC) or 1 (USDT).
  for (const sp of u.spotPositions || []) {
    const bal = Number(sp.scaledBalance.toString()) / 1e9;
    if (bal === 0) continue;
    if (sp.marketIndex === 0 || sp.marketIndex === 1) collateralEst += bal;
    else if (sp.marketIndex === 3) collateralEst += bal * (spotPrice.SOL ?? 0); // SOL spot is index 3 on Drift
  }
  for (const pos of positions) {
    const mk = marketsByIndex.get(pos.market)!;
    const im = pos.notional * mk.imr;
    const freeColl = Math.max(0, collateralEst + pos.pnl - im);
    const dist = freeColl / Math.abs(pos.base);
    pos.liqEstimate = pos.side === 'long' ? Math.max(0, pos.mark - dist) : pos.mark + dist;
    pos.distPct = (dist / pos.mark) * 100;
  }
  return { wallet: walletAddress.trim(), positions, totalNotional, totalPnl, collateralEst };
}
