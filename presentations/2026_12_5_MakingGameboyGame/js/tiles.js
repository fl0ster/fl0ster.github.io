// Slajd 5: tło gry pocięte na kafelki 8×8, liczenie unikalnych kafelków na żywo
// i powiększenie fragmentu z ditheringiem.
import { loadImage, GAME, nearestIndex } from './palette.js';

const TW = 20, TH = 18, S = 4;

export async function initTiles({ canvas, dither, uniqueEl, savedEl, src = 'mage_1_1_bg.png' }) {
  const img = await loadImage(GAME(src));
  const base = document.createElement('canvas');
  base.width = 160; base.height = 144;
  const bctx = base.getContext('2d');
  bctx.drawImage(img, 0, 0);
  const data = bctx.getImageData(0, 0, 160, 144).data;
  const idx = new Uint8Array(160 * 144);
  for (let i = 0; i < idx.length; i++) idx[i] = nearestIndex(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);

  // klucze kafelków
  const seen = new Map();
  const tiles = [];
  for (let ty = 0; ty < TH; ty++) {
    for (let tx = 0; tx < TW; tx++) {
      let key = '';
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) key += idx[(ty * 8 + y) * 160 + tx * 8 + x];
      const dup = seen.has(key);
      if (!dup) seen.set(key, tiles.length);
      tiles.push({ tx, ty, dup });
    }
  }
  const unique = seen.size;

  // fragment z największą ilością „szachownicy” (dithering)
  const CROP = 24;
  let best = { score: -1, x: 0, y: 0 };
  for (let y = 0; y <= 144 - CROP; y += 4) {
    for (let x = 0; x <= 160 - CROP; x += 4) {
      let s = 0;
      for (let yy = y; yy < y + CROP - 1; yy++) {
        for (let xx = x; xx < x + CROP - 1; xx++) {
          const p = idx[yy * 160 + xx];
          if (p !== idx[yy * 160 + xx + 1] && p !== idx[(yy + 1) * 160 + xx] && p === idx[(yy + 1) * 160 + xx + 1]) s++;
        }
      }
      if (s > best.score) best = { score: s, x, y };
    }
  }
  const dctx = dither.getContext('2d');
  dctx.imageSmoothingEnabled = false;
  dctx.drawImage(base, best.x, best.y, CROP, CROP, 0, 0, dither.width, dither.height);

  const ctx = canvas.getContext('2d');
  let step = -1;
  let progress = 0;
  let anim = 0;

  function render() {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(base, 0, 0, 160 * S, 144 * S);
    if (step >= 3) {
      // ramka pokazująca powiększony fragment
      ctx.strokeStyle = '#ff8fd0';
      ctx.lineWidth = 4;
      ctx.strokeRect(best.x * S, best.y * S, CROP * S, CROP * S);
    }
    if (step >= 1) {
      ctx.fillStyle = 'rgba(246, 234, 248, 0.2)';
      for (let x = 1; x < TW; x++) ctx.fillRect(x * 8 * S - 1, 0, 2, 144 * S);
      for (let y = 1; y < TH; y++) ctx.fillRect(0, y * 8 * S - 1, 160 * S, 2);
    }
    if (step >= 2) {
      let u = 0;
      for (let i = 0; i < Math.min(progress, tiles.length); i++) {
        const t = tiles[i];
        if (t.dup) {
          // powtórka: przygaszona i przekreślona – nie zajmuje miejsca w VRAM
          ctx.fillStyle = 'rgba(36, 9, 42, 0.78)';
          ctx.fillRect(t.tx * 8 * S, t.ty * 8 * S, 8 * S, 8 * S);
          ctx.strokeStyle = 'rgba(197, 138, 216, 0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(t.tx * 8 * S + 8, t.ty * 8 * S + 8 * S - 8);
          ctx.lineTo(t.tx * 8 * S + 8 * S - 8, t.ty * 8 * S + 8);
          ctx.stroke();
        } else {
          u++;
        }
      }
      uniqueEl.textContent = u;
      savedEl.textContent = progress >= tiles.length ? `· ${tiles.length - unique} repeats for free` : '';
    } else {
      uniqueEl.textContent = '…';
      savedEl.textContent = '';
    }
  }

  function setStep(s) {
    const prev = step;
    step = s;
    cancelAnimationFrame(anim);
    if (s >= 2 && prev < 2 && prev >= 0) {
      const t0 = performance.now();
      const run = () => {
        progress = Math.floor(((performance.now() - t0) / 2600) * tiles.length);
        render();
        if (progress < tiles.length) anim = requestAnimationFrame(run);
      };
      run();
    } else {
      progress = s >= 2 ? tiles.length : 0;
      render();
    }
  }

  return { setStep, unique, total: tiles.length };
}
