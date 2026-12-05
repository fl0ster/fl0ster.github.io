// Ekran Game Boya 160×144 renderowany na canvasie → THREE.CanvasTexture.
// Wszystko rysujemy w odcieniach DMG (jak w assetach GB Studio), a na końcu
// przemapowujemy całość na wybraną paletę (DMG / Foul Deamon / …).
import * as THREE from 'three';
import { PAL_RGB, nearestIndex, loadImage, GAME } from './palette.js';

export const W = 160;
export const H = 144;

const FILES = [
  'mage_1_1_bg.png', 'mage_2_2_bg.png', 'mage_3_3_bg.png', 'mage_1_lvl_bg.png',
  'mage_2_lvl_bg.png', 'mage_3_lvl_bg.png', 'slumber_0.png', 'slumber_1.png', 'fin.png',
  'player.png', 'apples.png', 'sock_1.png', 'sock_2.png', 'sock_3.png', 'book.png',
  'crow.png', 'candle.png', 'frame.png', 'cursor.png', 'gbs-mono.png',
];

/** Wspólny zestaw assetów pikselowych (ładowany raz). */
export const pixelAssets = (async () => {
  const entries = await Promise.all(
    FILES.map(async (f) => [f.replace('.png', ''), await loadImage(GAME(f))])
  );
  const A = Object.fromEntries(entries);
  A.font = buildFontAtlases(A['gbs-mono']);
  return A;
})();

// --- Font gbs-mono: 16 znaków w rzędzie, 8×8, od kodu 32 ------------------
function buildFontAtlases(img) {
  const mk = (fn) => {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) fn(d, i, nearestIndex(d[i], d[i + 1], d[i + 2]));
    ctx.putImageData(id, 0, 0);
    return c;
  };
  const SRC = [[224, 248, 207], [134, 192, 108], [48, 104, 80], [7, 24, 33]];
  return {
    box: img, // jasny tekst na ciemnozielonym tle (jak w grze)
    light: mk((d, i, k) => { if (k !== 0) d[i + 3] = 0; }),
    dark: mk((d, i, k) => {
      if (k !== 0) { d[i + 3] = 0; return; }
      [d[i], d[i + 1], d[i + 2]] = SRC[3];
    }),
  };
}

export function drawText(ctx, A, text, x, y, style = 'box') {
  const atlas = A.font[style];
  const s = String(text).toUpperCase();
  for (let i = 0; i < s.length; i++) {
    let code = s.charCodeAt(i) - 32;
    if (code < 0 || code > 95) code = 0;
    const sx = (code % 16) * 8;
    const sy = Math.floor(code / 16) * 8;
    ctx.drawImage(atlas, sx, sy, 8, 8, x + i * 8, y, 8, 8);
  }
}

/** Ramka 9-slice z ui/frame.png (24×24 = 3×3 kafelki). Wymiary w pikselach (×8). */
export function drawFrame(ctx, A, x, y, w, h) {
  const f = A.frame;
  const cols = w / 8;
  const rows = h / 8;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tx = c === 0 ? 0 : c === cols - 1 ? 16 : 8;
      const ty = r === 0 ? 0 : r === rows - 1 ? 16 : 8;
      ctx.drawImage(f, tx, ty, 8, 8, x + c * 8, y + r * 8, 8, 8);
    }
  }
}

export function drawSprite(ctx, img, frame, x, y, flip = false, fw = 16) {
  const fh = img.height;
  ctx.save();
  if (flip) {
    ctx.translate(Math.round(x) + fw, Math.round(y));
    ctx.scale(-1, 1);
    ctx.drawImage(img, frame * fw, 0, fw, fh, 0, 0, fw, fh);
  } else {
    ctx.drawImage(img, frame * fw, 0, fw, fh, Math.round(x), Math.round(y), fw, fh);
  }
  ctx.restore();
}

// --- Tryby ekranu --------------------------------------------------------
const MODES = {
  off(ctx) {
    ctx.fillStyle = '#306850';
    ctx.fillRect(0, 0, W, H);
  },

  image(ctx, A, t, o) {
    ctx.drawImage(A[o.src || 'mage_1_1_bg'], 0, 0);
  },

  title(ctx, A, t) {
    ctx.drawImage(A.mage_1_1_bg, 0, 0);
    drawFrame(ctx, A, 0, 112, 160, 32);
    drawText(ctx, A, 'FOUL DAEMON', 8, 120);
    drawText(ctx, A, 'I COMMAND THEE!', 8, 128);
    if (Math.floor(t * 2) % 2) ctx.drawImage(A.cursor, 144, 128);
  },

  dialogue(ctx, A, t, o) {
    const pages = o.pages || [['FOUL DAEMON', 'I COMMAND THEE!']];
    const per = o.per || 4.2;
    const local = t - (o.t0 || 0);
    const p = Math.floor(local / per) % pages.length;
    const tp = local % per;
    ctx.drawImage(A[o.bg || 'mage_2_2_bg'], 0, 0);
    drawFrame(ctx, A, 0, 112, 160, 32);
    let shown = Math.floor(tp * 18);
    pages[p].forEach((line, i) => {
      const part = line.slice(0, Math.max(0, shown));
      shown -= line.length;
      drawText(ctx, A, part, 8, 120 + i * 8);
    });
    if (shown > 0 && Math.floor(t * 2.5) % 2) ctx.drawImage(A.cursor, 144, 128);
  },

  walk(ctx, A, t) {
    ctx.drawImage(A.slumber_0, 0, 0);
    // trzy klatki gracza w powiększeniu „jak w edytorze sprite'ów”
    const frame = Math.floor(t * 4) % 3;
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = i === frame ? 1 : 0.35;
      drawSprite(ctx, A.player, i, 40 + i * 32, 104);
    }
    ctx.globalAlpha = 1;
    drawText(ctx, A, 'FRAME ' + (frame + 1) + '/3', 40, 128, 'light');
  },

  apples(ctx, A, t, o) {
    ctx.drawImage(A.mage_2_lvl_bg, 0, 0);
    const apples = [[34, 46, 1], [104, 40, 1], [56, 82, 0], [118, 88, 1], [80, 60, 1]];
    const collected = Math.floor((t % 15) / 3);
    apples.forEach(([x, y, f], i) => {
      if (i < collected) return;
      drawSprite(ctx, A.apples, f, x, y);
    });
    // gracz krąży po planszy
    const a = t * 0.9;
    const px = 72 + Math.cos(a) * 38;
    const py = 66 + Math.sin(a * 1.3) * 22;
    drawSprite(ctx, A.player, Math.floor(t * 6) % 3, px, py, Math.sin(a) > 0);
    const time = 90 - (Math.floor(t) % 90);
    drawText(ctx, A, 'TIME: ' + String(time).padStart(2, ' '), 8, 128);
    drawText(ctx, A, 'GOAL: ' + (5 - collected), 96, 128);
  },

  socks(ctx, A, t) {
    ctx.drawImage(A.mage_1_lvl_bg, 0, 0);
    const socks = [[28, 40, 'sock_1'], [112, 44, 'sock_2'], [48, 76, 'sock_3'], [116, 80, 'sock_1'], [80, 50, 'sock_2']];
    socks.forEach(([x, y, s], i) => {
      const bob = Math.sin(t * 3 + i) > 0.6 ? -1 : 0;
      ctx.drawImage(A[s], x, y + bob);
    });
    const a = t * 0.8;
    drawSprite(ctx, A.player, Math.floor(t * 6) % 3, 72 + Math.sin(a) * 40, 64 + Math.cos(a * 1.7) * 18, Math.cos(a) < 0);
    drawText(ctx, A, 'TIME: ' + String(60 - (Math.floor(t) % 60)).padStart(2, ' '), 8, 128);
    drawText(ctx, A, 'GOAL: 2', 96, 128);
  },

  nameentry(ctx, A, t, o) {
    ctx.drawImage(A.slumber_0, 0, 0);
    drawFrame(ctx, A, 0, 112, 160, 32);
    const names = o.names || ['AAA', 'FIL', 'UJ!'];
    const name = names[Math.floor(t / 2.4) % names.length];
    const local = t % 2.4;
    const shown = name.slice(0, Math.min(3, Math.floor(local * 3) + 1));
    drawText(ctx, A, 'ENTER NAME', 40, 120);
    drawText(ctx, A, shown, 68, 128);
    if (Math.floor(t * 3) % 2) drawText(ctx, A, '_', 68 + shown.length * 8, 128);
  },

  tiles(ctx, A, t, o) {
    ctx.drawImage(A[o.src || 'mage_1_1_bg'], 0, 0);
  },

  // efekt HBlank: w każdej linii inna wartość SCX (scroll tła) → tło faluje.
  // Sprite'y i Window nie zależą od SCX, więc stoją prosto.
  hblank(ctx, A, t) {
    const bg = A.mage_1_1_bg;
    const WIN_Y = 112; // od tej linii zaczyna się Window (okno dialogu)
    for (let y = 0; y < WIN_Y; y++) {
      const scx = Math.round(Math.sin(y * 0.11 + t * 3.2) * 7 + Math.sin(y * 0.03 - t * 1.3) * 3);
      const dx = ((-scx % W) + W) % W;
      ctx.drawImage(bg, 0, y, W - dx, 1, dx, y, W - dx, 1);
      if (dx) ctx.drawImage(bg, W - dx, y, dx, 1, 0, y, dx, 1); // tło zawija się jak mapa 32×32
    }
    drawSprite(ctx, A.player, Math.floor(t * 5) % 3, 72, 84);
    drawFrame(ctx, A, 0, WIN_Y, 160, 32);
    drawText(ctx, A, 'SCX CHANGES', 8, 120);
    drawText(ctx, A, 'ON EVERY LINE', 8, 128);
  },
};

// Tryby, które rysują siatkę 8×8 po przemapowaniu palety
const GRID_MODES = new Set(['tiles']);

export class GBScreen {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.ctx.imageSmoothingEnabled = false;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.state = { mode: 'off', palette: 'deamon' };
    this.key = '';
    this.t0 = 0;
    this.assets = null;
    this.lut = new Map();
    pixelAssets.then((A) => { this.assets = A; }).catch((e) => console.warn(e));
  }

  /** Ustaw tryb: {mode, palette, ...opcje}. Ten sam tryb → brak restartu animacji. */
  set(state, now) {
    const key = JSON.stringify(state);
    if (key === this.key) return;
    if (state.mode !== this.state.mode) this.t0 = now ?? performance.now() / 1000;
    this.key = key;
    this.state = { palette: 'deamon', ...state };
  }

  update(time) {
    const A = this.assets;
    if (!A) return;
    const { ctx } = this;
    const s = this.state;
    const t = time - this.t0;
    const fn = MODES[s.mode] || MODES.off;
    ctx.clearRect(0, 0, W, H);
    fn(ctx, A, t, s);
    // przemapowanie palety (cache: kolor źródłowy → kolor docelowy)
    const pal = PAL_RGB[s.palette] || PAL_RGB.deamon;
    const id = ctx.getImageData(0, 0, W, H);
    const d = id.data;
    const lut = this.lut;
    lut.clear();
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) { d[i] = pal[3][0]; d[i + 1] = pal[3][1]; d[i + 2] = pal[3][2]; d[i + 3] = 255; continue; }
      const k = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
      let c = lut.get(k);
      if (!c) { c = pal[nearestIndex(d[i], d[i + 1], d[i + 2])]; lut.set(k, c); }
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
    }
    ctx.putImageData(id, 0, 0);
    if (GRID_MODES.has(s.mode)) {
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      for (let x = 8; x < W; x += 8) ctx.fillRect(x, 0, 1, H);
      for (let y = 8; y < H; y += 8) ctx.fillRect(0, y, W, 1);
    }
    this.texture.needsUpdate = true;
  }
}
