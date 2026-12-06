# PerpWatch — Spike Report (6 Des 2026, ~07:47–09:00 WIB)

**Verdict: FULL RADAR — build jalan.** Bukan fallback. Arsitektur di bawah.

## Yang terbukti jalan (bukti dari run langsung)
- **RPC publik `api.mainnet-beta.solana.com` hidup** — slot terbaca, `program.account.perpMarket.all()` = **86 market dalam ~2 detik** (SOL/BTC/ETH/JUP/HYPE + 81 market lain incl. prediction markets).
- **SDK stable `@drift-labs/sdk@2.156.0` WORKS** untuk market fetch + decode per-akun. **Beta 2.163.0-beta.13 BROKEN** — `subscribe()`/`fetchAllUserAccounts()` gagal decode (`Union.decode` null) pada akun legacy; jangan pakai beta.
- **User accounts: 206.984 total** (dihitung via getProgramAccounts + dataSlice 0 byte, ~30 dtk).
- **Manual parse offset User account TERVERIFIKASI 30/30** vs SDK decode (spike9b): authority @8, spotPositions @104 (8×40B), perpPositions @424 (8×96B; base i64 @+8, quoteEntry i64 @+32, marketIndex u16 @+92). Slice 0..1200 cukup untuk semua posisi.
- **Decode per-akun: 19/20 OK** (1 akun legacy gagal — skip saja). Posisi terbuka ada (~3% akun sampel).
- **Presisi:** FUNDING_RATE_PRECISION 1e9, BASE_PRECISION 1e9, QUOTE/PRICE_PRECISION 1e6.
- **CoinGecko public API jalan** (SOL $57,35 / BTC $43.192 / ETH $1.335,77) — cadangan harga.

## Peringatan keras (pengaruhi arsitektur)
1. **Data on-chain di sandbox ini STALE SNAPSHOT.** Market `lastUpdateSlot` 410.366.402 vs slot chain 477.987.565 (~67 juta slot di belakang); fetch ulang 60 dtk kemudian IDENTIK. Di browser juri (internet asli) data akan live — app HARUS fetch saat runtime + tampilkan "data as of slot X" dengan jujur. Jangan klaim live kalau yang tampil snapshot.
2. **Harga Drift vs CoinGecko TIDAK COCOK di sandbox** (SOL on-chain ~$84 vs CG $57). Keduanya konsisten internal. **JANGAN CAMPUR SUMBER** — semua hitungan likuidasi pakai harga Drift (oracle + mark) saja; CG hanya display sekunder. Kalau dicampur, angka PnL/health jadi ngawur.
3. **Pyth Hermes 401** (diblokir proxy/endpoint) — jangan pakai Hermes. Harga dari Drift oracle langsung.
4. **`fetchAllUserAccounts()` TIDAK BISA DIPAKAI** — payload >512MB (Node string limit) + decode gagal di akun legacy. Scan harus chunked (256 chunk by authority-first-byte, dataSlice 0..1200, parse manual, retry+backoff — RPC flaky, `fetch failed` sesekali).
5. **Phoenix SDK TIDAK DI-SPIKE** (budget spike habis) — orderbook depth Phoenix DICORET dari scope. Kalkulator kaskade pakai OI + posisi snapshot.

## Arsitektur build (diputuskan dari spike)
1. **Panel market live** — fetch runtime `perpMarket.all()` (2 dtk): funding, OI long/short, mark, volume24h. Top market SOL/BTC/ETH/dst.
2. **Radar snapshot** — scan chunked 206.984 user (background, sekarang) → top-200 posisi by notional + estimasi health/liq price → `public/radar_snapshot.json` + timestamp. Jujur dilabeli snapshot + slot.
3. **Watchlist** — paste address → fetch 1 akun user live → posisi + health (fetch per-akun terbukti jalan).
4. **Kalkulator what-if** — dari OI + posisi snapshot (tanpa Phoenix).
5. **Harga: Drift-only** untuk semua hitungan; CG hanya label sekunder.

## File spike
- `build/spike/` (beta SDK — JANGAN dipakai) dan `build/spike-stable/` (stable 2.156.0 — yang dipakai): spike1–9b .mjs + node_modules masing-masing.
- Scan produksi: `build/scan/scan_users.mjs` (background, log `scan.log`).
