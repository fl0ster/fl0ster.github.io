// Warstwy PPU: Background, Window, Sprite'y (OAM) + złożony obraz LCD
// budowany linia po linii.
import * as THREE from 'three';
import { pixelAssets, drawFrame, drawText, drawSprite, W, H } from '../screen.js';
import { remapImageData } from '../palette.js';
import { registerPart } from './common.js';

const PW = 4.8;
const PH = (PW * 144) / 160;
const PALETTE = 'dmg'; // zielone grafiki ze sceny ze skarpetkami (oryginalne kolory DMG)
const OUTLINE = '#ffd6ff';

function mkCanvas() {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  return c;
}

function mkTex(c) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function remapCanvas(c) {
  const ctx = c.getContext('2d');
  const id = ctx.getImageData(0, 0, c.width, c.height);
  remapImageData(id, PALETTE);
  ctx.putImageData(id, 0, 0);
}

function layerMesh(tex, opaque) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(PW, PH),
    new THREE.MeshBasicMaterial({ map: tex, transparent: !opaque, toneMapped: false, side: THREE.DoubleSide, depthWrite: opaque })
  );
  g.add(m);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(PW, PH)),
    new THREE.LineBasicMaterial({ color: '#e7c6f0', transparent: true, opacity: 0.85 })
  );
  g.add(edges);
  if (!opaque) {
    const ghost = new THREE.Mesh(
      new THREE.PlaneGeometry(PW, PH),
      new THREE.MeshBasicMaterial({ color: '#a563bd', transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false })
    );
    g.add(ghost);
  }
  // linia skanowania na tej warstwie
  const scan = new THREE.Mesh(
    new THREE.PlaneGeometry(PW + 0.25, 0.05),
    new THREE.MeshBasicMaterial({ color: '#ffe6ff', transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false })
  );
  scan.position.z = 0.03;
  g.add(scan);
  g.userData.scan = scan;
  return g;
}

export function createPPU() {
  const root = new THREE.Group();
  root.name = 'ppu';
  const canvases = { bg: mkCanvas(), win: mkCanvas(), spr: mkCanvas(), lcd: mkCanvas() };
  const textures = Object.fromEntries(Object.entries(canvases).map(([k, c]) => [k, mkTex(c)]));
  const layers = {
    bg: layerMesh(textures.bg, true),
    win: layerMesh(textures.win, false),
    spr: layerMesh(textures.spr, false),
    lcd: layerMesh(textures.lcd, true),
  };
  // pozycje: warstwy złożone (explode 0) vs rozsunięte (explode 1)
  const spread = {
    bg: [[0, 0, 0], [-3.4, 1.4, -4.2]],
    win: [[0, 0, 0.02], [-1.7, 0.7, -2.1]],
    spr: [[0, 0, 0.04], [0, 0, 0]],
    lcd: [[0, 0, 0.06], [3.6, -1.5, 3.2]],
  };
  for (const [k, g] of Object.entries(layers)) {
    g.position.set(...spread[k][0]);
    const e = spread[k][1].map((v, i) => v - spread[k][0][i]);
    registerPart(root, k, g, e);
    root.add(g);
  }

  let ready = false;
  let composite = null;
  let variants = null;
  let variant = null;
  const applyVariant = (v) => {
    if (!variants || v === variant) return;
    variant = v;
    const sctx = canvases.spr.getContext('2d');
    sctx.clearRect(0, 0, W, H);
    sctx.drawImage(variants[v].spr, 0, 0);
    textures.spr.needsUpdate = true;
    composite = variants[v].comp;
  };
  root.userData.setVariant = (v) => applyVariant(v || 'normal');
  pixelAssets.then((A) => {
    // BG
    const bctx = canvases.bg.getContext('2d');
    bctx.drawImage(A.mage_2_lvl_bg, 0, 0);
    remapCanvas(canvases.bg);
    // Window: HUD na dole (czas i cel), jak w poziomie ze skarpetkami
    const wctx = canvases.win.getContext('2d');
    drawFrame(wctx, A, 0, 120, 160, 24);
    drawText(wctx, A, 'TIME: 60', 8, 128);
    drawText(wctx, A, 'GOAL: 4', 96, 128);
    remapCanvas(canvases.win);
    // Sprite'y: dwa warianty.
    // normal: gracz + skarpetki (każdy sprite 16×16 = dwa kafelki 8×16 w OAM)
    // oam:    rząd 6 skarpetek w jednej linii = 12 wpisów OAM → PPU bierze pierwsze 10,
    //         6. skarpetka (wpisy 11 i 12) nie jest rysowana
    const ROW_Y = 50;
    const SETS = {
      normal: { sprites: [
        [A.player, 0, 72, 62], [A.sock_1, 0, 30, 36], [A.sock_1, 0, 114, 40],
        [A.sock_1, 0, 40, 88], [A.sock_1, 0, 110, 92],
      ], hidden: [] },
      oam: { sprites: [
        ...[0, 1, 2, 3, 4, 5].map((i) => [A.sock_1, 0, 10 + i * 24, ROW_Y]),
        [A.player, 0, 72, 90],
      ], hidden: [5], row: ROW_Y },
    };
    const build = ({ sprites, hidden = [], row }) => {
      const spr = mkCanvas();
      const sctx = spr.getContext('2d');
      if (row != null) { // pas linii, w której jest za dużo sprite'ów
        sctx.fillStyle = 'rgba(255, 143, 208, 0.28)';
        sctx.fillRect(0, row, W, 16);
      }
      const art = mkCanvas();
      const actx = art.getContext('2d');
      sprites.forEach(([img, f, x, y]) => drawSprite(actx, img, f, x, y));
      remapCanvas(art);
      sctx.drawImage(art, 0, 0);
      sctx.lineWidth = 1;
      sctx.setLineDash([2, 1]);
      sprites.forEach(([, , x, y], i) => {
        const out = hidden.includes(i);
        sctx.strokeStyle = out ? '#ff5fa8' : OUTLINE;
        sctx.strokeRect(x + 0.5, y + 0.5, 7, 15);
        sctx.strokeRect(x + 8.5, y + 0.5, 7, 15);
        if (out) { // przekreślenie: wpisy 11 i 12 się nie mieszczą
          sctx.setLineDash([]);
          sctx.beginPath();
          sctx.moveTo(x, y); sctx.lineTo(x + 16, y + 16);
          sctx.moveTo(x + 16, y); sctx.lineTo(x, y + 16);
          sctx.stroke();
          sctx.setLineDash([2, 1]);
        }
      });
      // złożony obraz: tło + widoczne sprite'y + Window (bez obrysów OAM)
      const comp = mkCanvas();
      const cctx = comp.getContext('2d');
      cctx.drawImage(canvases.bg, 0, 0);
      const clean = mkCanvas();
      const clctx = clean.getContext('2d');
      sprites.forEach(([img, f, x, y], i) => { if (!hidden.includes(i)) drawSprite(clctx, img, f, x, y); });
      remapCanvas(clean);
      cctx.drawImage(clean, 0, 0);
      cctx.drawImage(canvases.win, 0, 0);
      return { spr, comp };
    };
    variants = { normal: build(SETS.normal), oam: build(SETS.oam) };
    applyVariant('normal');
    for (const k of ['bg', 'win', 'spr']) textures[k].needsUpdate = true;
    ready = true;
  });

  // 154 linie na klatkę (144 widoczne + 10 VBlank). Zwolnione ~45×, żeby było widać.
  const LINES = 154;
  root.userData.update = (t, speed = 1) => {
    if (!ready) return;
    const line = Math.floor((t * 60 * speed) % LINES);
    const visible = line < 144;
    for (const g of Object.values(layers)) {
      const s = g.userData.scan;
      s.visible = visible;
      s.position.y = PH / 2 - ((line + 0.5) / 144) * PH;
    }
    const lctx = canvases.lcd.getContext('2d');
    if (line === 0 || !visible) {
      if (line === 0) {
        lctx.fillStyle = '#071821';
        lctx.fillRect(0, 0, W, H);
      }
    }
    if (visible) {
      lctx.drawImage(composite, 0, line, W, 1, 0, line, W, 1);
      // dorysuj ewentualnie pominięte linie (przy niskim fps)
      const last = root.userData.lastLine ?? -1;
      if (last < line - 1 && last >= 0) {
        lctx.drawImage(composite, 0, last, W, line - last, 0, last, W, line - last);
      }
      textures.lcd.needsUpdate = true;
    }
    root.userData.lastLine = visible ? line : -1;
    root.userData.line = line;
  };
  root.userData.PW = PW;
  root.userData.PH = PH;
  return root;
}
