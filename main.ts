// Vol-Scaled True-Anchor Washout Sniper V47 — BTC race 24h (btc-race-24h-20261130-0200). L1 vol-scaled dynamic dip, L2 latched anchor arming, L3 trough+rebound trigger, L4 staged entry/exit, L5 micro-buy guardrail insurance. Deterministic: no clock, no env, no random.
import { runBars } from './vendor/makefun-bars.ts';
const SYM = 'CBBTC', MIC = 1_000_000n, KV = 4.1, OFF = 90, TP = 270, SL = 170, CHUNK = 316n * MIC, STAGES = 3, COOL = 120, MAXSHOT = 2, MICRO = 1500000n, WIN_LO = 60, WIN_HI = 1350, INSURE_BAR = 1436;
const closes: number[] = [], rets: number[] = [];
let open0 = 0, prevC = 0, armed = false, trough = 0, troughBar = -1, entering = false, stage = 0, shots = 0, lastEntry = -1000000, peakGain = 0, trades = 0, pendingChunk = false, filledChunks = 0, triggerBar = -1;
const sma = (n: number) => { const a = closes.slice(-n); return a.reduce((s, x) => s + x, 0) / a.length; };
const rAgo = (n: number, c: number) => { const a = closes[closes.length - 1 - n]; return a === undefined ? 0 : ((c - a) * 10000) / a; };
function buyChunk() { return [{ side: 'buy' as const, symbol: SYM, notional_quote_units: CHUNK, max_slippage_bps: 15 }]; }
await runBars({
  onBatch(state, batch) {
    if (state.warmingUp) return [];
    const c = state.close(SYM); if (c === null) return [];
    const cn = Number(c), bar = batch.bars.find((b) => b.symbol === SYM);
    if (closes.length === 0 && bar) open0 = Number(bar.o);
    if (prevC > 0) { rets.push(Math.abs(cn - prevC) * 10000 / prevC); if (rets.length > 120) rets.shift(); }
    prevC = cn; closes.push(cn);
    const i = state.seq - state.warmupBars;
    for (const f of batch.fills) { if (f.side === 'buy') { if (f.status === 'filled') { trades++; pendingChunk = false; filledChunks++; if (filledChunks >= STAGES) entering = false; } else if (f.status === 'rejected') pendingChunk = false; continue; } if (f.status !== 'filled') continue; trades++; if (f.side === 'sell') { armed = false; trough = 0; troughBar = -1; entering = false; stage = 0; peakGain = 0; pendingChunk = false; filledChunks = 0; } }
    const pos = state.positions.get(SYM), qty = pos?.qty ?? 0n, cost = pos?.cost ?? 0n;
    const val = qty > 0n ? state.value(SYM, qty) : 0n, gain = cost > 0n ? Number(((val - cost) * 10000n) / cost) : 0;
    if (qty > 0n && !entering) { if (gain > peakGain) peakGain = gain; if (gain <= -SL || gain >= TP || (peakGain >= 130 && gain <= peakGain - 80)) return [{ side: 'sell' as const, symbol: SYM, qty, max_slippage_bps: 100 }]; }
    if (entering) { if (pendingChunk) return []; if (filledChunks < STAGES) { if (i - triggerBar > 10) { entering = false; } else { stage = filledChunks + 1; pendingChunk = true; return buyChunk(); } } else entering = false; }
    const max480 = Math.max(...closes.slice(-480)), anchor = Math.min(open0, sma(360));
    const rms = rets.length ? Math.sqrt(rets.reduce((s, r) => s + r * r, 0) / rets.length) : 0, vol60 = rms * Math.sqrt(60), dynDip = Math.max(130, KV * vol60), dropHi = ((max480 - cn) * 10000) / max480;
    if (!armed && i >= WIN_LO && i <= WIN_HI && shots < MAXSHOT && i - lastEntry >= COOL && dropHi >= dynDip && cn * 10000 <= anchor * (10000 - OFF)) { armed = true; trough = cn; troughBar = i; }
    if (armed) { if (cn < trough) { trough = cn; troughBar = i; } if (!entering && qty === 0n && shots < MAXSHOT && i >= WIN_LO && i <= WIN_HI && i - troughBar >= 8 && ((cn - trough) * 10000) / trough >= 20 && rAgo(5, cn) > 0 && rAgo(30, cn) >= -40) { entering = true; stage = 1; shots++; lastEntry = i; triggerBar = i; filledChunks = 0; pendingChunk = true; return buyChunk(); } }
    if (i === INSURE_BAR && trades === 0 && qty === 0n && state.cash >= 2n * MIC) return [{ side: 'buy' as const, symbol: SYM, notional_quote_units: MICRO, max_slippage_bps: 15 }];
    return [];
  },
});
