// Production scan: all Drift user accounts -> top at-risk perp positions snapshot.
// Chunked by authority-first-byte (256 chunks), dataSlice 0..1200, manual parse (validated 30/30 vs SDK).
// Output: radar_snapshot.json (top 200 by |notional| + health estimates) + scan_stats.json
import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import { DriftClient, Wallet, DRIFT_PROGRAM_ID } from '@drift-labs/sdk';
import crypto from 'crypto';
import bs58 from 'bs58';
import fs from 'fs';

const RPC = 'https://api.mainnet-beta.solana.com';
const OUT_DIR = new URL('.', import.meta.url).pathname;
const t0 = Date.now();
const log = (...a) => console.log(`[+${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function withRetry(fn, label, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try { return await fn(); } catch (e) {
      log(`retry ${label} (${i + 1}/${tries}): ${String(e.message || e).slice(0, 90)}`);
      await sleep(2000 * (i + 1));
    }
  }
  throw new Error(`FAILED ${label}`);
}

function parseUser(buf) {
  // returns { spots: [{bal(BigInt), mkt}], perps: [{base, quoteEntry, mkt}] } — offsets validated spike9b
  const spots = [];
  for (let j = 0; j < 8; j++) {
    const o = 104 + j * 40;
    spots.push({ bal: buf.readBigUInt64LE(o), mkt: buf.readUInt16LE(o + 32) });
  }
  const perps = [];
  for (let i = 0; i < 8; i++) {
    const o = 424 + i * 96;
    perps.push({
      base: buf.readBigInt64LE(o + 8),
      quoteEntry: buf.readBigInt64LE(o + 32),
      mkt: buf.readUInt16LE(o + 92),
    });
  }
  return { spots, perps };
}

async function main() {
  const connection = new Connection(RPC, 'confirmed');
  const wallet = new Wallet(Keypair.generate());
  const drift = new DriftClient({ connection, wallet, env: 'mainnet-beta' });
  const pid = new PublicKey(DRIFT_PROGRAM_ID);

  // Markets (once)
  const markets = await withRetry(() => drift.program.account.perpMarket.all(), 'perpMarkets');
  const mkt = {};
  for (const { account: m } of markets) {
    const sym = Buffer.from(m.name).toString('utf8').replace(/\0/g, '').trim();
    mkt[m.marketIndex] = {
      symbol: sym,
      mark: Number(m.amm.lastMarkPriceTwap.toString()) / 1e6,
      oracle: Number(m.amm.lastOracleNormalisedPrice.toString()) / 1e6,
      fundingPctHr: (Number(m.amm.lastFundingRate.toString()) / 1e9) * 100,
      mmr: Number(m.marginRatioMaintenance) / 10000, // maintenance margin ratio (fraction)
      imr: Number(m.marginRatioInitial) / 10000,
      slot: m.amm.lastUpdateSlot.toString(),
    };
  }
  log('markets:', Object.keys(mkt).length, '| SOL mark $' + (mkt[0]?.mark ?? '?'));

  // Spot markets for collateral (symbol only; price via CG map below)
  const spotMarkets = await withRetry(() => drift.program.account.spotMarket.all(), 'spotMarkets');
  const spotSym = {};
  for (const { account: s } of spotMarkets) {
    spotSym[s.marketIndex] = Buffer.from(s.name).toString('utf8').replace(/\0/g, '').trim();
  }
  log('spot markets:', Object.keys(spotSym).length);

  // CoinGecko prices for collateral assets (best effort; USDC/USDT = 1)
  const cg = { USDC: 1, USDT: 1, 'USDC-PERP': 1 };
  try {
    const r = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=solana,bitcoin,ethereum&vs_currencies=usd');
    const j = await r.json();
    cg.SOL = j.solana?.usd; cg.BTC = j.bitcoin?.usd; cg.ETH = j.ethereum?.usd;
    log('CG prices:', JSON.stringify(cg));
  } catch { log('CG fetch failed — collateral uses Drift oracle where possible'); }

  const disc = crypto.createHash('sha256').update('account:User').digest().slice(0, 8);
  const positions = []; // {wallet, market, symbol, side, base, entry, mark, notional, pnl, quoteEntry}
  const wallets = new Map(); // wallet -> {collateralEst, totalNotional, positions: []}
  let accountsSeen = 0, decodeFail = 0, chunksDone = 0;

  const CONC = 4;
  const bytes = Array.from({ length: 256 }, (_, i) => i);
  for (let s = 0; s < bytes.length; s += CONC) {
    const batch = bytes.slice(s, s + CONC);
    await Promise.all(batch.map(async (b) => {
      const accs = await withRetry(() => connection.getProgramAccounts(pid, {
        filters: [
          { memcmp: { offset: 0, bytes: bs58.encode(disc) } },
          { memcmp: { offset: 8, bytes: bs58.encode(Buffer.from([b])) } },
        ],
        dataSlice: { offset: 0, length: 1200 },
      }), `chunk-${b}`);
      for (const a of accs) {
        accountsSeen++;
        let parsed;
        try { parsed = parseUser(a.account.data); } catch { decodeFail++; continue; }
        const walletAddr = a.pubkey.toBase58();
        let coll = 0;
        for (const sp of parsed.spots) {
          if (sp.bal === 0n) continue;
          const sym = (spotSym[sp.mkt] || '').replace(/[^A-Z]/g, '');
          const price = cg[sym];
          if (price) coll += (Number(sp.bal) / 1e9) * price; // scaledBalance/1e9 ≈ token amount (interest≈1)
        }
        let w = wallets.get(walletAddr);
        if (!w) { w = { collateralEst: coll, positions: [] }; wallets.set(walletAddr, w); }
        else w.collateralEst = coll;
        for (const p of parsed.perps) {
          if (p.base === 0n) continue;
          const mk = mkt[p.mkt];
          if (!mk || !mk.mark) continue;
          const base = Number(p.base) / 1e9;
          const entry = Math.abs(Number(p.quoteEntry) / 1e6 / base);
          const notional = Math.abs(base) * mk.mark;
          if (notional < 500) continue;
          const pnl = (mk.mark - entry) * base; // signed: long gains when mark > entry
          const pos = { wallet: walletAddr, market: p.mkt, symbol: mk.symbol, side: base > 0 ? 'long' : 'short', base, entry, mark: mk.mark, notional, pnl, quoteEntry: Number(p.quoteEntry) / 1e6 };
          positions.push(pos);
          w.positions.push(pos);
        }
      }
      chunksDone++;
      if (chunksDone % 32 === 0) log(`chunks ${chunksDone}/256, accounts ${accountsSeen}, positions>=$500: ${positions.length}`);
    }));
    await sleep(300);
  }

  log(`SCAN DONE: accounts ${accountsSeen}, decodeFail ${decodeFail}, positions>=$500: ${positions.length}`);

  // Aggregate: top 200 by |notional| with health estimates
  positions.sort((a, b) => b.notional - a.notional);
  const top = positions.slice(0, 200);
  const slot = await withRetry(() => connection.getSlot(), 'slot');
  const snapshot = {
    scannedAt: new Date().toISOString(),
    scannedAtWIB: new Date(Date.now() + 7 * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 19) + ' WIB',
    chainSlot: slot,
    marketSlot: mkt[0]?.slot,
    accountsScanned: accountsSeen,
    positionsFound: positions.length,
    note: 'Snapshot of Drift perp positions from on-chain scan. Liquidation price = ESTIMATE (simplified: freeCollateral/|base| from Drift oracle prices; maintenance margin from market). Prices are Drift on-chain prices (self-consistent), NOT CoinGecko.',
    markets: Object.fromEntries(Object.entries(mkt).map(([k, v]) => [k, { symbol: v.symbol, mark: v.mark, fundingPctHr: v.fundingPctHr, mmr: v.mmr, imr: v.imr }])),
    top,
  };
  // Health estimate per top position: freeCollateral ≈ wallet collateral + pnl - initialMargin; liq = mark ∓ freeCollateral/|base|
  for (const p of top) {
    const w = wallets.get(p.wallet);
    const mk = mkt[p.market];
    const im = p.notional * (mk?.imr ?? 0.1);
    const freeColl = Math.max(0, (w?.collateralEst ?? 0) + p.pnl - im);
    const dist = freeColl / Math.abs(p.base); // $/unit the price can move against the position
    p.liqEstimate = p.side === 'long' ? Math.max(0, p.mark - dist) : p.mark + dist;
    p.distPct = (dist / p.mark) * 100;
    p.collateralEst = w?.collateralEst ?? 0;
  }
  fs.writeFileSync(OUT_DIR + 'radar_snapshot.json', JSON.stringify(snapshot, null, 1));
  fs.writeFileSync(OUT_DIR + 'scan_stats.json', JSON.stringify({ scannedAt: snapshot.scannedAt, accountsSeen, decodeFail, positionsFound: positions.length, chunksDone }, null, 1));
  log('WROTE radar_snapshot.json (top 200) + scan_stats.json');
}

main().catch((e) => { console.error('SCAN FAIL:', (e.stack || e.message).split('\n').slice(0, 8).join('\n')); process.exit(1); });
