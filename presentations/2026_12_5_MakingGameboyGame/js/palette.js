// Palety i narzędzia do grafiki pikselowej.
// Wszystkie assety gry są zapisane w 4 odcieniach DMG (GB Studio) – tutaj
// mapujemy je na dowolną 4-kolorową paletę.

export const PALETTES = {
  // od najjaśniejszego do najciemniejszego
  dmg: ['#E0F8CF', '#86C06C', '#306850', '#071821'],
  deamon: ['#a563bd', '#732973', '#4a1063', '#311031'], // project/palettes/deamon.gbsres
  pocket: ['#E3E6C9', '#A9AE95', '#5F6450', '#25281D'],
  gbcWarm: ['#F8E8C8', '#D89048', '#A82820', '#301850'], // Default BG 1 z GB Studio
};

// Kolory źródłowe (GB Studio) → indeks 0..3
const SRC = [
  [224, 248, 207],
  [134, 192, 108],
  [48, 104, 80],
  [7, 24, 33],
];

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export const PAL_RGB = Object.fromEntries(
  Object.entries(PALETTES).map(([k, v]) => [k, v.map(hexToRgb)])
);

export function nearestIndex(r, g, b) {
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < 4; i++) {
    const s = SRC[i];
    const d = (r - s[0]) ** 2 + (g - s[1]) ** 2 + (b - s[2]) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

/** Przemapuj ImageData (in place) z odcieni DMG na podaną paletę. */
export function remapImageData(img, palette) {
  const pal = PAL_RGB[palette] || PAL_RGB.dmg;
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const c = pal[nearestIndex(d[i], d[i + 1], d[i + 2])];
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
  }
  return img;
}

const imageCache = new Map();
export function loadImage(src) {
  if (!imageCache.has(src)) {
    imageCache.set(src, new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error('Brak pliku: ' + src));
      im.src = src;
    }));
  }
  return imageCache.get(src);
}

/** Zwraca canvas z obrazkiem przemapowanym na paletę. */
export function recolor(img, palette) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  if (palette && palette !== 'source') {
    const id = ctx.getImageData(0, 0, c.width, c.height);
    remapImageData(id, palette);
    ctx.putImageData(id, 0, 0);
  }
  return c;
}

export const GAME = (name) => `assets/game/${name}`;
