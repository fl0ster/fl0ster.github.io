// Slajd „Dwa słowa o dźwięku”: 4 kanały APU Game Boya.
// Oscyloskopy (canvas) pokazują, czym różnią się kanały, a klik / klawisze 1–5
// odtwarzają ich brzmienie syntetyzowane próbka po próbce (Web Audio, offline).

const SR = 44100;
const DUTIES = [0.125, 0.25, 0.5, 0.75];
const fmtPct = (d) => `${d * 100}%`;

// --- kształty fali kanału Wave: 32 próbki × 4 bity (0–15) ------------------------
const q4 = (f) => Array.from({ length: 32 }, (_, i) => Math.max(0, Math.min(15, Math.round(f(i / 32)))));
const WAVES = [
  ['sinus', q4((p) => 7.5 + 7.5 * Math.sin(p * Math.PI * 2))],
  ['saw', q4((p) => p * 15.99 - 0.5)],
  ['triangle', q4((p) => (p < 0.5 ? p * 2 : 2 - p * 2) * 15)],
  ['custom', [15, 15, 14, 12, 9, 6, 4, 3, 3, 4, 6, 8, 10, 11, 11, 10, 8, 6, 5, 4, 4, 5, 7, 9, 11, 12, 13, 13, 12, 10, 7, 3]],
];

// --- LFSR kanału Noise (15-bit lub 7-bit) ------------------------------------------
function lfsrBits(short, n) {
  let s = 0x7fff;
  const out = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const bit = (s ^ (s >> 1)) & 1;
    s = (s >> 1) | (bit << 14);
    if (short) s = (s & ~(1 << 6)) | (bit << 6);
    out[i] = s & 1 ? -1 : 1;
  }
  return out;
}
const NOISE_LONG = lfsrBits(false, 4096);
const NOISE_SHORT = lfsrBits(true, 4096);

// --- syntezator ----------------------------------------------------------------------------
const NOTE = (name) => {
  const m = /^([A-G])(#?)(\d)$/.exec(name);
  const semi = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[m[1]] + (m[2] ? 1 : 0) + (+m[3] - 4) * 12;
  return 440 * 2 ** (semi / 12);
};

function pulse(buf, t0, dur, freq, duty, vol, decay = 0) {
  const i0 = Math.floor(t0 * SR), n = Math.floor(dur * SR);
  let ph = 0;
  for (let i = 0; i < n && i0 + i < buf.length; i++) {
    const t = i / SR;
    const f = typeof freq === 'function' ? freq(t) : freq;
    ph = (ph + f / SR) % 1;
    const env = decay ? Math.max(0, 1 - t / decay) : 1;
    buf[i0 + i] += (ph < duty ? 1 : -1) * vol * Math.round(env * 15) / 15; // głośność 4-bit
  }
}

function wave(buf, t0, dur, freq, table, vol) {
  const i0 = Math.floor(t0 * SR), n = Math.floor(dur * SR);
  let ph = 0;
  for (let i = 0; i < n && i0 + i < buf.length; i++) {
    ph = (ph + freq / SR) % 1;
    const tail = Math.min(1, (n - i) / 200);
    buf[i0 + i] += ((table[Math.floor(ph * 32)] / 7.5) - 1) * vol * tail;
  }
}

function noise(buf, t0, dur, clock, short, vol, decay) {
  const bits = short ? NOISE_SHORT : NOISE_LONG;
  const i0 = Math.floor(t0 * SR), n = Math.floor(dur * SR);
  let ph = 0;
  for (let i = 0; i < n && i0 + i < buf.length; i++) {
    ph += clock / SR;
    const env = Math.max(0, 1 - i / SR / decay);
    buf[i0 + i] += bits[Math.floor(ph) % bits.length] * vol * Math.round(env * 15) / 15;
  }
}

const DEMOS = {
  // CH1: moneta (dwie nuty) + skok (sweep w górę)
  1: [1.3, (b) => {
    pulse(b, 0, 0.08, NOTE('B5'), 0.5, 0.2);
    pulse(b, 0.08, 0.4, NOTE('E6'), 0.5, 0.2, 0.4);
    pulse(b, 0.65, 0.3, (t) => 260 * 2 ** (t * 6), 0.25, 0.2, 0.3);
  }],
  // CH2: arpeggio z obwiednią głośności
  2: [1.1, (b) => {
    ['C5', 'E5', 'G5', 'C6', 'G5'].forEach((n, i) => pulse(b, i * 0.2, 0.2, NOTE(n), 0.25, 0.2, 0.2));
  }],
  // CH3: linia basu na własnej fali
  3: [1.7, (b) => {
    ['A2', 'A2', 'C3', 'E2', 'G2', 'G2', 'E2', 'A2'].forEach((n, i) => wave(b, i * 0.2, 0.18, NOTE(n), WAVES[3][1], 0.3));
  }],
  // CH4: perkusja: stopa, hi-hat (7-bit), werbel
  4: [1.7, (b) => {
    for (let i = 0; i < 8; i++) {
      const t = i * 0.2;
      if (i % 4 === 0) noise(b, t, 0.15, 1800, false, 0.3, 0.15);
      else if (i % 4 === 2) noise(b, t, 0.2, 9000, false, 0.25, 0.2);
      noise(b, t + 0.1, 0.05, 30000, true, 0.12, 0.05);
    }
  }],
  // wszystkie razem: 2 takty, A-moll
  5: [3.4, (b) => {
    const e = 0.2;
    ['A4', 'C5', 'E5', 'D5', 'C5', 'B4', 'C5', 'A4', 'E5', 'G5', 'F5', 'E5', 'D5', 'C5', 'B4', 'A4']
      .forEach((n, i) => pulse(b, i * e, e * 0.95, NOTE(n), 0.5, 0.11, e * 1.6));
    ['E4', 'E4', 'F4', 'F4', 'G4', 'G4', 'E4', 'E4']
      .forEach((n, i) => pulse(b, i * 2 * e, 2 * e, NOTE(n), 0.125, 0.06, 2 * e * 1.2));
    ['A2', 'A2', 'F2', 'F2', 'G2', 'G2', 'E2', 'E2']
      .forEach((n, i) => wave(b, i * 2 * e, 2 * e * 0.9, NOTE(n), WAVES[0][1], 0.22));
    for (let i = 0; i < 16; i++) {
      const t = i * e;
      if (i % 4 === 0) noise(b, t, 0.15, 1800, false, 0.2, 0.15);
      if (i % 4 === 2) noise(b, t, 0.18, 9000, false, 0.15, 0.18);
      noise(b, t, 0.04, 30000, true, 0.06, 0.04);
    }
  }],
};

let actx = null;
let current = null;
const cache = {};
function play(id, onEnd) {
  actx = actx || new AudioContext();
  if (actx.state === 'suspended') actx.resume();
  if (!cache[id]) {
    const [dur, fill] = DEMOS[id];
    const data = new Float32Array(Math.ceil(dur * SR));
    fill(data);
    const ab = actx.createBuffer(1, data.length, SR);
    ab.copyToChannel(data, 0);
    cache[id] = ab;
  }
  try { current?.stop(); } catch { /* już zatrzymany */ }
  const src = actx.createBufferSource();
  src.buffer = cache[id];
  src.connect(actx.destination);
  src.onended = () => { if (current === src) current = null; onEnd?.(); };
  src.start();
  current = src;
  return cache[id].duration;
}

// --- oscyloskopy -------------------------------------------------------------------------
function setupCanvas(c) {
  const ctx = c.getContext('2d');
  return { c, ctx, W: c.width, H: c.height };
}

function grid({ ctx, W, H }) {
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(165, 99, 189, .16)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += W / 12) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += H / 4) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(165, 99, 189, .38)';
  ctx.beginPath(); ctx.moveTo(0, H / 2 + 0.5); ctx.lineTo(W, H / 2 + 0.5); ctx.stroke();
}

function trace({ ctx }, pts, color = '#f6eaf8') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'miter';
  ctx.shadowColor = '#a563bd';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.restore();
}

// fala prostokątna jako lista punktów (pionowe zbocza)
function squarePts(W, H, cycles, duty, offset, amp) {
  const pts = [];
  const hi = H / 2 - amp * (H * 0.38), lo = H / 2 + amp * (H * 0.38);
  const per = W / cycles;
  let x = -((offset % 1) * per);
  while (x < W) {
    pts.push([Math.max(0, x), lo], [Math.max(0, x), hi]);
    const xe = Math.min(W, x + per * duty);
    pts.push([xe, hi], [xe, lo]);
    x += per;
    pts.push([Math.min(W, x), lo]);
  }
  return pts;
}

const DRAW = {
  1(s, t) { // duty zmienia się co 1,6 s, potem sweep w górę
    const k = Math.floor(t / 1.6) % 5;
    const local = t % 1.6;
    let cycles = 4, duty, tag;
    if (k < 4) { duty = DUTIES[k]; tag = `duty ${fmtPct(duty)}`; }
    else { duty = 0.5; cycles = 2.5 * 2 ** (local * 1.2); tag = 'sweep ↑ (pitch rising)'; }
    grid(s);
    trace(s, squarePts(s.W, s.H, cycles, duty, t * 0.8, 1));
    return tag;
  },
  2(s, t) { // stała wysokość, obwiednia głośności opada i wraca
    const local = t % 1.2;
    const amp = Math.max(0.08, Math.round((1 - local / 1.1) * 15) / 15);
    const duty = Math.floor(t / 2.4) % 2 ? 0.25 : 0.5;
    grid(s);
    trace(s, squarePts(s.W, s.H, 6, duty, t * 0.8, amp));
    return `envelope ↓ · volume ${Math.round(amp * 15)}/15`;
  },
  3(s, t) { // 32 próbki × 16 poziomów, kształt zmienia się co 2 s
    const [name, table] = WAVES[Math.floor(t / 2) % WAVES.length];
    grid(s);
    const { ctx, W, H } = s;
    const periods = 2, n = 32 * periods, step = W / n;
    const off = Math.floor((t * 24) % 32);
    ctx.fillStyle = 'rgba(165, 99, 189, .22)';
    const pts = [];
    for (let i = 0; i < n; i++) {
      const v = table[(i + off) % 32];
      const y = H - 10 - (v / 15) * (H - 20);
      ctx.fillRect(i * step + 1, y, step - 2, H - 10 - y);
      pts.push([i * step, y], [(i + 1) * step, y]);
    }
    trace(s, pts);
    return `shape: ${name} · 32 samples × 16 levels`;
  },
  4(s, t) { // LFSR: 15-bit (syk) vs 7-bit (powtarzalny, metaliczny)
    const short = Math.floor(t / 2.2) % 2 === 1;
    const bits = short ? NOISE_SHORT : NOISE_LONG;
    grid(s);
    const { W, H } = s;
    const n = 96, step = W / n, off = Math.floor(t * 40);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const y = H / 2 - bits[(i + off) % (short ? 127 : 4096)] * H * 0.38;
      pts.push([i * step, y], [(i + 1) * step, y]);
    }
    trace(s, pts);
    return short ? '7-bit LFSR: pattern repeats every 127 steps (metallic)' : '15-bit LFSR: noise (hiss, snare)';
  },
};

export function initSound(root) {
  if (!root) return null;
  const chans = [...root.querySelectorAll('.apu-ch')].map((el) => ({
    el, id: +el.dataset.ch, scope: setupCanvas(el.querySelector('canvas')), tag: el.querySelector('.apu-tag'),
  }));
  const allBtn = root.querySelector('.apu-all');
  const mark = (els, dur) => {
    els.forEach((e) => e.classList.add('playing'));
    setTimeout(() => els.forEach((e) => e.classList.remove('playing')), dur * 1000);
  };
  const trigger = (id) => {
    chans.forEach((c) => c.el.classList.remove('playing'));
    allBtn?.classList.remove('playing');
    const dur = play(id);
    if (id === 5) mark([...chans.map((c) => c.el), allBtn].filter(Boolean), dur);
    else mark([chans[id - 1].el], dur);
  };
  chans.forEach((c) => c.el.addEventListener('click', () => trigger(c.id)));
  allBtn?.addEventListener('click', () => trigger(5));

  const t0 = performance.now();
  const loop = () => {
    if (root.classList.contains('active')) {
      const t = (performance.now() - t0) / 1000;
      chans.forEach((c) => {
        const tag = DRAW[c.id](c.scope, t);
        if (c.tag.textContent !== tag) c.tag.textContent = tag;
      });
    }
    requestAnimationFrame(loop);
  };
  loop();
  return { trigger };
}
