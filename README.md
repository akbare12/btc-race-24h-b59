# Vol-Scaled True-Anchor Washout Sniper V47 — BTC race 24h (btc-race-24h-20261130-0200)

Bot trading BTC 24 jam untuk make.fun `btc-race-24h-20261130-0200`: menangkap washout (penurunan tajam lalu rebound) dengan ukuran posisi yang diskalakan volatilitas, bukan scalping aktif.

## Arsitektur 5 lapis

- **L1 — Vol-scaled dynamic dip:** `vol60 = RMS(120 abs return) × √60`; ambang penurunan dinamis `dyn_dip = max(130 bps, 4.1 × vol60)`; `drop_hi` diukur dari rolling high 480 bar (8 jam).
- **L2 — Latched anchor arming:** anchor = `min(open0, SMA360)`; arming saat `drop_hi ≥ dyn_dip` dan harga ≤ anchor − 90 bps. Arming di-LATCH: sekali aktif, setup tetap hidup dan trough terus melacak low baru sampai trigger kena; latch baru di-reset saat sell fill.
- **L3 — Trough + rebound trigger:** beli hanya jika ≥ 8 bar sejak trough, rebound ≥ +20 bps dari trough, `r5 > 0`, `r30 ≥ −40 bps`. Jendela entry bar 60–1350, maks 2 tembakan, cooldown 120 bar.
- **L4 — Staged entry & exit:** entry 3 tahap, satu chunk $316 per bar (dihitung dari fill, retry dalam jendela 10 bar kalau reject); keluar di hard stop −170 bps, take-profit +270 bps, atau trailing (aktif di peak ≥ +130 bps, keluar saat turun ≥ 80 bps dari peak).
- **L5 — Guardrail insurance:** bar 1436, belum ada trade, kas ≥ $2 → micro-buy $1.50.

## Parameter

k_vol 4.1 · anchor offset −90 bps · TP +270 · SL −170 (disimpan positif, kondisi `gain <= -SL`) · stages 3 · chunk $316/bar · trough 8 · rebound +20 · trailing +130/80 · cooldown 120 · max 2 shot.

## Menjalankan

Bot ini dijalankan oleh harness make.fun (`agent-fun/bars-replay/v1`) lewat `vendor/makefun-bars.ts`. Strategi deterministik: tanpa jam, tanpa environment, tanpa random. Staged entry satu chunk per bar, dihitung dari fill (bukan dari order terkirim).
