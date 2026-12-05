// Sterowanie talią: slajdy, kroki, klawisze, skalowanie, widok prelegenta.
import { Stage } from './stage3d.js';
import { initTiles } from './tiles.js';
import { drawQR } from './qr.js';
import { initSound } from './sound.js';
import { loadImage, recolor, GAME } from './palette.js';

const deck = document.getElementById('deck');
const slides = [...document.querySelectorAll('.slide')];
const PASSIVE = new URLSearchParams(location.search).has('passive');

const stage = new Stage({ canvas: document.getElementById('gl'), labelLayer: document.getElementById('labels3d') });

slides.forEach((s) => {
  const steps = [...s.querySelectorAll('[data-step]')].map((e) => +e.dataset.step);
  s.steps = s.dataset.steps ? +s.dataset.steps : Math.max(0, ...steps);
});

let idx = 0;
let step = 0;

// --- skalowanie 1920×1080 -------------------------------------------------
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  const sc = Math.min(w / 1920, h / 1080);
  const left = (w - 1920 * sc) / 2, top = (h - 1080 * sc) / 2;
  deck.style.transform = `translate(${left}px, ${top}px) scale(${sc})`;
  stage.resize({ left, top, width: 1920 * sc, height: 1080 * sc });
}
window.addEventListener('resize', resize);
resize();

// --- postęp, mapa strony ------------------------------------------------

const progress = document.getElementById('progress');
progress.innerHTML = slides.map(() => '<i></i>').join('');
const sitemap = document.getElementById('sitemap');
const sitemapList = document.getElementById('sitemap-list');
sitemapList.innerHTML = slides
  .map((s, i) => `<li data-i="${i}"><span>${String(i + 1).padStart(2, '0')}</span>${s.dataset.title}</li>`)
  .join('');
sitemapList.addEventListener('click', (e) => {
  const li = e.target.closest('li');
  if (!li) return;
  toggleSitemap(false);
  go(+li.dataset.i, 0);
});
function toggleSitemap(on = sitemap.hidden) {
  sitemap.hidden = !on;
}

// --- placeholdery TODO i przekolorowanie grafik ------------------------------
document.querySelectorAll('img[data-todo]').forEach((img) => {
  const name = img.dataset.todo;
  img.addEventListener('error', () => {
    const ph = document.createElement('div');
    ph.className = img.className + ' todo-ph';
    ph.innerHTML = `<span>🚧 UNDER CONSTRUCTION<br>assets/TODO/${name}</span>`;
    img.replaceWith(ph);
  }, { once: true });
  img.src = 'assets/TODO/' + name;
});

// slajd 10: za szerokie obrazki scen powoli przewijają się w poziomie
document.querySelectorAll('.scene-card img').forEach((img) => {
  const pan = () => {
    const bw = 236, bh = 212; // rozmiar ramki z css (.scene-card img); slajd może być ukryty
    const shown = (img.naturalWidth * bh) / img.naturalHeight; // szerokość po object-fit: cover
    const extra = shown - bw;
    if (extra < 24) return;
    img.classList.add('pan');
    img.style.setProperty('--pan-time', `${Math.max(8, extra / 22).toFixed(1)}s`); // ~22 px/s
  };
  if (img.complete && img.naturalWidth) pan(); else img.addEventListener('load', pan, { once: true });
});

document.querySelectorAll('img[data-pal]').forEach(async (img) => {
  const src = await loadImage(img.getAttribute('src'));
  img.src = recolor(src, img.dataset.pal).toDataURL();
});
loadImage(GAME('player.png')).then((im) => {
  document.querySelector('.sprite-frames')?.style.setProperty('--sheet', `url(${recolor(im, 'deamon').toDataURL()})`);
});

// --- slajd 7: dźwięk (oscyloskopy + odtwarzanie kanałów) -------------------------------
const sound = initSound(document.querySelector('.slide[data-scene="sound"]'));

// --- slajd 6: kafelki -----------------------------------------------------------
let tiles = null;
initTiles({
  canvas: document.getElementById('tiles-canvas'),
  dither: document.getElementById('dither-canvas'),
  uniqueEl: document.getElementById('tile-unique'),
  savedEl: document.getElementById('tile-saved'),
}).then((t) => { tiles = t; if (slides[idx].dataset.scene === 'graphics') tiles.setStep(step); })
  .catch((e) => console.warn(e));

// --- slajd 20: QR -------------------------------------------------------------
drawQR(document.getElementById('qr'), 'https://aare.itch.io/foul-deamon-i-command-thee');

// --- slajd 17: „debugger” -----------------------------------------------------------
const dbg = { goal: 5, sock: 0, match: 0, candle: 0, timer: 90 };
let dbgTimer = 0;
function dbgTick() {
  dbg.timer = dbg.timer > 0 ? dbg.timer - 1 : 90;
  const r = Math.random();
  if (r < 0.25) dbg.sock = dbg.sock ? 0 : 1 + Math.floor(Math.random() * 6);
  else if (r < 0.4) dbg.match = dbg.sock ? dbg.sock : 0;
  else if (r < 0.5) dbg.goal = dbg.goal > 0 ? dbg.goal - 1 : 5;
  else if (r < 0.58) dbg.candle = (dbg.candle + 1) % 4;
  for (const [k, v] of Object.entries(dbg)) {
    const td = document.querySelector(`[data-dbg="${k}"]`);
    if (td && td.textContent !== String(v)) {
      td.textContent = v;
      td.classList.remove('flash'); void td.offsetWidth; td.classList.add('flash');
    }
  }
}

// --- linia skanowania (slajd 5) zsynchronizowana z 3D ------------------------------
const marker = document.getElementById('ppu-marker');
function syncMarker() {
  const line = stage.objects.ppu?.obj.userData.line;
  if (line != null && slides[idx].dataset.scene === 'ppu') marker.style.setProperty('--line', line);
  requestAnimationFrame(syncMarker);
}
syncMarker();

// --- nawigacja ---------------------------------------------------------------------
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('gb-deck') : null;

function render() {
  const s = slides[idx];
  slides.forEach((el, i) => el.classList.toggle('active', i === idx));
  s.querySelectorAll('[data-step]').forEach((el) => {
    const n = +el.dataset.step;
    el.classList.toggle('shown', step >= n);
    el.classList.toggle('now', step === n);
  });
  s.querySelectorAll('[data-until]').forEach((el) => el.classList.toggle('gone', step > +el.dataset.until));
  document.getElementById('part-name').textContent = s.dataset.part;
  [...progress.children].forEach((el, i) => {
    el.className = i < idx ? 'done' : i === idx ? 'cur' : '';
  });
  [...sitemapList.children].forEach((el, i) => el.classList.toggle('cur', i === idx));
  stage.setState(s.dataset.scene, step);

  if (s.dataset.scene === 'graphics' && tiles) tiles.setStep(step);
  clearInterval(dbgTimer);
  if (s.dataset.scene === 'debugger') dbgTimer = setInterval(dbgTick, 900);

  if (!PASSIVE) history.replaceState(null, '', `#/${idx + 1}/${step}`);
  broadcast();
}

function broadcast() {
  if (!channel || PASSIVE) return;
  const s = slides[idx];
  const next = slides[idx + 1];
  channel.postMessage({
    type: 'state', idx, step, steps: s.steps, total: slides.length,
    title: s.dataset.title, part: s.dataset.part,
    notes: s.querySelector('.notes')?.innerHTML || '',
    nextTitle: step < s.steps ? `${s.dataset.title} · step ${step + 1}/${s.steps}` : next ? next.dataset.title : '— end —',
  });
}

function go(i, k = 0) {
  idx = Math.max(0, Math.min(slides.length - 1, i));
  step = Math.max(0, Math.min(slides[idx].steps, k));
  render();
}
function next() {
  if (step < slides[idx].steps) go(idx, step + 1);
  else if (idx < slides.length - 1) go(idx + 1, 0);
}
function prev() {
  if (step > 0) go(idx, step - 1);
  else if (idx > 0) go(idx - 1, slides[idx - 1].steps);
}

function fromHash() {
  const m = location.hash.match(/#\/(\d+)(?:\/(\d+))?/);
  if (m) go(+m[1] - 1, +(m[2] || 0));
  else go(0, 0);
}
window.addEventListener('hashchange', fromHash);

function openPresenter() {
  window.open('presenter.html', 'gb-presenter', 'width=1180,height=800');
}

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); next(); }
  else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); prev(); }
  else if (k === 'Home') go(0, 0);
  else if (k === 'End') go(slides.length - 1, 0);
  else if (k === 'f' || k === 'F') {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen();
  } else if (k === 'p' || k === 'P') openPresenter();
  else if (k === 'o' || k === 'O') toggleSitemap();
  else if (k === 'Escape') toggleSitemap(false);
  else if (slides[idx].dataset.scene === 'sound' && '12345'.includes(k) && k.length === 1) sound?.trigger(+k);
  else if (k === 'b' || k === 'B' || k === '.') {
    const b = document.getElementById('blackout');
    b.hidden = !b.hidden;
  }
});

if (channel) {
  channel.onmessage = ({ data }) => {
    if (PASSIVE) return;
    if (data.type === 'hello') broadcast();
    if (data.type === 'next') next();
    if (data.type === 'prev') prev();
    if (data.type === 'goto') go(data.idx, data.step || 0);
  };
}

fromHash();
