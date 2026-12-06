# Solana Perps and Prediction Markets Hackathon — PREP (scout, 6 Des 2026 ~07:45 WIB)

**Status: SCOUTED — belum build, belum submit. Parent yang putuskan.**

## Fakta terverifikasi (halaman resmi, dibaca langsung 6 Des 2026)

- **Situs resmi:** https://hackathons.solana.com/hackathons/perps-and-prediction-markets
  (hub: https://hackathons.solana.com/hackathons — listing: LIVE, $51.000, "3 tracks", "Due in 3 days")
- **Penyelenggara:** Solana Foundation. **Online, gratis, tanpa fee/kartu/deposit** — tidak ada biaya apa pun
  disebut di halaman resmi; registrasi + submit lewat situs hackathon.
- **Hadiah main track ($50.000, Solana Foundation):** 1st **$9.900** / 2nd $9.000 / 3rd $8.500 /
  4th $8.000 / 5th $7.500 / 6th $7.100. Dinilai lintas semua submission.
- **Sponsor bounty — PREDICT Spark $1.000:** best use of pm-AMM (harus CORE produk, bukan fitur
  samping/mock; repo publik + demo singkat). Kriteria: **Traction (bobot terbesar — user/trade/
  volume/fee on-chain nyata, bukan rencana)**, Why pm-AMM, Narrative, Depth of integration,
  Product today, Standalone potential. **Hadiahnya INVESTASI $1.000 (bukan grant)** + bantuan raise
  s.d. $25.000 di Backable. Didanai treasury $PREDICT via futarchy proposal #002. Kalau tidak ada
  submission yang memenuhi bar, tidak ada pemenang.
- **Free infra (bukan hadiah, untuk semua peserta):** OrbitFlare Developer RPC plan ($49/bln) gratis
  1 minggu — klaim: signup orbitflare.com + tiket Discord, **tanpa kartu**. Helius Developer plan
  ($49/bln, 10M credits/bln, 50 rps) gratis 1 bulan — klaim: signup dashboard.helius.dev + pesan
  Telegram @bradyowen dengan email signup.
- **Deadline submit: Selasa 8 Des 2026 16:00 ET = Rabu 9 Des 2026 04:00 WIB.** Judging s.d. 15 Des,
  pemenang diumumkan di halaman hackathon. **Sisa waktu saat scout: ~68 jam (~2,8 hari).**
- **Jendela build: 1–8 Des 2026.** Karya yang disubmit HARUS dibangun selama hackathon (boleh
  memperluas proyek yang sudah ada — juri menilai apa yang dibangun selama hackathon, dan harus
  dinyatakan apa yang baru; komponen open-source boleh kalau diungkap).
- **Eligibility (halaman resmi):** individu dan tim, **satu submission per tim**. Tidak ada daftar
  negara yang dikecualikan di halaman resmi; agregator (devgrantsdaily) menulis "Worldwide".
  **Indonesia: TIDAK ADA larangan tertulis — lolos sejauh yang bisa diverifikasi dari halaman resmi.**
  Tidak ada syarat umur tertulis di halaman.
- **Juri main track:** Phoenix Trade, World, Solflare (tertera sebagai partner "Judging the main track").
- **Submit:** register, lalu Submit Project sebelum deadline. Minimal SATU link: GitHub, live demo,
  atau video. Undang teammate dari form submit. Edit boleh sampai tutup.
- **Pendaftar:** 1.115 sign-up (dilaporkan cryptonews.gg 1 Des — sumber sekunder, bukan halaman resmi;
  jumlah submission akhir tidak diketahui, realistis 100–300).

## Rubrik / bar menang (halaman resmi — kualitatif, tanpa skor angka)

Satu pertanyaan juri: **"could this be a real product that people will actually use?"**
Yang dinilai: (1) user + masalah nyata, (2) demo end-to-end yang benar-benar jalan, (3) alasan
produk itu milik Solana, (4) kualitas eksekusi.

**BAR MENANG (1st $9.900):** demo live yang jalan end-to-end dengan data live, wedge yang tajam
(bukan terminal generik), UX bersih, video demo ≤2 menit yang meyakinkan — mengalahkan
terminal/aggregator generik yang akan mendominasi 1.115 pendaftar. Tidak ada rubrik angka
publik, jadi tidak ada target skor numerik; yang ada adalah kalahkan "produk demo generik".
**Lantai realistis:** 4th–6th ($7.100–$8.000) kalau demo live + wedge jelas; di luar 6 besar =
$0 (hanya 6 tempat dibayar di main track).

## Konsep TERKUAT: "PerpWatch" — radar likuidasi + funding perps Solana

**Satu kalimat:** dashboard live yang menunjukkan siapa yang akan terlikuidasi di harga berapa
(Phoenix + Drift perps), funding rate ekstrem, open interest + long/short skew, watchlist wallet,
dan kalkulator "what-if" kaskade likuidasi — dengan alert.

**Kenapa konsep ini menang dibanding alternatif:**
- Masalah nyata + spesifik (trader perps takut likuidasi; ini wedge yang disebut halaman resmi:
  "margin and risk engines, liquidations and keepers" + "risk dashboards"). Bukan terminal
  generik ke-50.
- Demo end-to-end TANPA dana: semua data publik on-chain (posisi, funding, OI) via RPC gratis —
  **tidak butuh wallet berisi dana, tidak melanggar FUNDS RULE.** User cukup connect wallet
  kosong/read-only untuk watchlist — tidak ada transaksi yang memindahkan dana.
- Menarik bagi juri Phoenix (mereka juri; produk ini membuat ekosistem perps mereka lebih aman).
- Aset yang sudah dimiliki parent dan bisa dipakai: CoinGecko Analyst API key (valid s.d.
  31 Des 2026, sudah ter-wiring via Cloudflare worker) untuk harga; pola risk-band/cohort dari
  Tailwatch (bukan reuse kode submit — bangun fresh selama hackathon, sesuai aturan).
- Alternatif yang dipertimbangkan dan DITOLAK: (a) market-creation tool di pm-AMM (mengejar bounty
  $1.000) — dokumentasi pm-AMM tipis, integrasi 2,5 hari berisiko tinggi, DAN kriteria bounty
  membobot Traction terbesar (user/volume on-chain nyata) yang tidak mungkin didapat build baru
  dalam 2 hari — bounty itu praktis tidak bisa dimenangkan, apalagi hadiahnya investasi bukan
  grant; (b) paper-trading terminal — terlalu generik, puluhan pendaftar akan bikin yang sama;
  (c) agregator prediction market — data market Solana masih tipis, risiko data kosong saat demo.

**Fitur (prioritas ketat, 2,5 hari):**
1. Radar likuidasi live: posisi besar dekat likuidasi (jarak harga → likuidasi, health factor),
   diurutkan berdasarkan ukuran. Sumber: Phoenix + Drift via Helius/OrbitFlare RPC.
2. Funding rate + OI + long/short skew per market (SOL, BTC, ETH perps).
3. Kalkulator what-if: "kalau SOL turun X% → $Y posisi terlikuidasi" (kaskade estimate).
4. Watchlist wallet (paste address, tanpa connect wajib) + alert sederhana.
5. Deploy live (Cloudflare Pages — parent sudah terkoneksi) + repo publik + video demo ≤2 menit.

## Effort + risiko

- **Effort:** ~2 hari build + 0,5 hari video/submit. Hari 1: klaim RPC (Helius + OrbitFlare),
  scaffold Next.js, baca posisi Phoenix/Drift + feed harga (Pyth gratis + CoinGecko). Hari 2:
  UI radar + watchlist + kalkulator, deploy live. Hari 3 (8 Des): video demo, polish, submit
  (target aman 8 Des 20:00 WIB — 8 jam sebelum tutup).
- **Risiko TERBESAR:** parsing data akun on-chain Phoenix/Drift memakan hari 1 (layout akun, SDK).
  Mitigasi: kalau parsing akun mentok 6 jam, fallback ke data harga (Pyth + CoinGecko) + posisi
  simulasi dari leaderboard publik + funding/OI (yang sudah pasti bisa) — produk tetap demo-able
  sebagai "funding + liquidation-risk monitor", hanya tanpa daftar posisi individu live.
- **Risiko #2: KONFLIK KAPASITAS.** Deadline ini (9 Des 04:00 WIB) hanya 5 jam SEBELUM Reddit
  Game of the Day tutup (9 Des 09:00 WIB) — builder Circuit sedang jalan dan butuh parent di
  hari yang sama. Codegeist build mulai ~10 Des. Parent harus memutuskan urutan: Reddit dulu
  atau Perps dulu — keduanya tidak bisa jadi prioritas #1 di jam yang sama.
- **Risiko #3:** 1.115 pendaftar; banyak tim sudah build sejak 1 Des (kita masuk hari ke-6 dari 8).
  Keunggulan kita: wedge tajam + demo live + video — bukan jumlah fitur.

## Langkah build hari-1 (kalau parent GAS)

1. Klaim Helius Developer 1 bulan + OrbitFlare Developer 1 minggu (keduanya tanpa kartu).
2. Register di hackathons.solana.com (akun: claracare101-prog / claracare101@gmail.com).
3. Scaffold repo publik baru `perps-liquidation-radar` (BUKAN sebelum parent setuju).
4. Spike 2 jam: baca 1 market Phoenix + 1 market Drift via RPC — buktikan data posisi bisa dibaca.
   Kalau gagal → putuskan fallback (risiko #1) di jam yang sama, jangan lanjut buta.
5. Wire feed harga Pyth + CoinGecko (sudah ada key + worker).

## Checklist submit

- [ ] Repo GitHub publik (README: apa yang dibangun selama hackathon, cara jalanin)
- [ ] Live demo (URL publik, data live)
- [ ] Video demo ≤2 menit (screen recording + narasi)
- [ ] Submit Project di hackathons.solana.com sebelum 9 Des 04:00 WIB (target 8 Des 20:00 WIB)
- [ ] Sebutkan di deskripsi: dibangun 6–8 Des selama hackathon; komponen open-source yang dipakai

## Catatan

- Payout: "Winners are contacted through the site about payout" — detail payout (wallet/chain)
  tidak ditulis di halaman; diputuskan parent saat menang (payout wallet TIDAK PERNAH di-connect
  ke situs).
- Listing hub menulis "3 tracks" tapi halaman detail tidak menguraikan 3 track — yang ada main
  track + sponsor bounties. Bukan blocker.
- Spark $1.000 JANGAN jadi target utama: hadiah investasi + bar traction mustahil dalam 2 hari.
  Kalau pm-AMM ternyata gampang diintegrasikan, jadikan bonus — bukan rencana.
