// Proceduralny kartridż Game Boya (5,7 × 6,5 × 0,8 cm) według zdjęcia oryginału:
// prostokąt z lekko zaokrąglonymi rogami, u góry wypukły owalny panel z karbowaniem
// po bokach, pod nim wgłębienie na etykietę, niżej strzałka ▼, z tyłu u dołu złącze.
import * as THREE from 'three';
import { plastic, metal, roundedSlab, roundedShape, canvasTexture } from './common.js';

const CW = 5.7, CH = 6.5, CD = 0.8;
const PLATE = 0.05; // grubość „ramki” wokół wgłębienia na etykietę
const RECESS = { w: 4.8, h: 4.15, y: -0.42 };

function roundedRectPath(path, cx, cy, w, h, r) {
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
  path.moveTo(x0 + r, y0);
  path.lineTo(x1 - r, y0);
  path.quadraticCurveTo(x1, y0, x1, y0 + r);
  path.lineTo(x1, y1 - r);
  path.quadraticCurveTo(x1, y1, x1 - r, y1);
  path.lineTo(x0 + r, y1);
  path.quadraticCurveTo(x0, y1, x0, y1 - r);
  path.lineTo(x0, y0 + r);
  path.quadraticCurveTo(x0, y0, x0 + r, y0);
  return path;
}

/**
 * @param {object} o
 * @param {THREE.Texture} o.label  tekstura etykiety (proporcje 460×400)
 * @param {string} o.color         kolor plastiku
 */
export function createCartridge({ label, color = '#77737c' } = {}) {
  const g = new THREE.Group();
  const base = new THREE.Color(color);
  const mat = plastic(color, { roughness: 0.55 });
  const raised = plastic(base.clone().multiplyScalar(1.06), { roughness: 0.5 });
  const shade = plastic(base.clone().multiplyScalar(0.82), { roughness: 0.65 });

  // korpus (z = -CD/2 … CD/2 - PLATE)
  const bodyD = CD - PLATE;
  const body = new THREE.Mesh(roundedSlab(CW, CH, bodyD, { tl: 0.2, tr: 0.2, br: 0.2, bl: 0.2 }, 0.06), mat);
  body.position.z = -CD / 2;
  g.add(body);
  const zFront = -CD / 2 + bodyD; // dno wgłębienia

  // ramka z otworem na etykietę (daje wgłębienie)
  const plateShape = roundedShape(CW - 0.14, CH - 0.14, { tl: 0.14, tr: 0.14, br: 0.14, bl: 0.14 });
  plateShape.holes.push(roundedRectPath(new THREE.Path(), 0, RECESS.y, RECESS.w, RECESS.h, 0.12));
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(plateShape, { depth: PLATE, bevelEnabled: false, curveSegments: 10 }), mat);
  plate.position.z = zFront;
  g.add(plate);
  const zTop = zFront + PLATE; // przednia powierzchnia

  // dno wgłębienia (ciemniejsze, widać je wokół etykiety)
  const well = new THREE.Mesh(new THREE.PlaneGeometry(RECESS.w, RECESS.h), shade);
  well.position.set(0, RECESS.y, zFront + 0.003);
  g.add(well);

  if (label) {
    const lab = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 4.0),
      new THREE.MeshStandardMaterial({ map: label, roughness: 0.75 })
    );
    lab.position.set(0, RECESS.y, zFront + 0.02);
    lab.name = 'label';
    g.add(lab);
  }

  // owalny wypukły panel u góry (tu na oryginale jest wytłoczone logo)
  const panelW = 4.1, panelH = 1.05, panelY = CH / 2 - 0.95;
  const panelShape = roundedRectPath(new THREE.Shape(), 0, 0, panelW, panelH, panelH / 2);
  const panel = new THREE.Mesh(
    new THREE.ExtrudeGeometry(panelShape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.03, bevelSegments: 2, curveSegments: 16 }),
    raised
  );
  panel.position.set(0, panelY, zTop);
  g.add(panel);

  // karbowanie po obu stronach panelu
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.075, 0.07), raised);
      r.position.set(side * (CW / 2 - 0.36), panelY + 0.33 - i * 0.22, zTop + 0.02);
      g.add(r);
    }
  }

  // strzałka ▼ pod etykietą
  const arrow = new THREE.Shape();
  arrow.moveTo(-0.3, 0); arrow.lineTo(0.3, 0); arrow.lineTo(0, -0.3); arrow.lineTo(-0.3, 0);
  const am = new THREE.Mesh(new THREE.ExtrudeGeometry(arrow, { depth: 0.025, bevelEnabled: false }), shade);
  am.position.set(0, RECESS.y - RECESS.h / 2 - 0.12, zTop);
  g.add(am);

  // złącze: szczelina na dolnej krawędzi i styki z tyłu
  const slot = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.04, 0.5), new THREE.MeshStandardMaterial({ color: '#1b1820', roughness: 0.9 }));
  slot.position.set(0, -CH / 2 - 0.005, -0.05);
  g.add(slot);
  const pins = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.5, 0.03), metal('#d4ae5a', 0.25));
  pins.position.set(0, -CH / 2 + 0.3, -CD / 2 - 0.012);
  g.add(pins);
  return g;
}

export const CART_SIZE = { w: CW, h: CH, d: CD };

// --- Etykiety -------------------------------------------------------------
const P = { dark: '#311031', mid: '#4a1063', hi: '#732973', lite: '#a563bd', cream: '#f3e6f7', dmg: '#86C06C' };

function labelBase(ctx, w, h, band, title, subtitle) {
  ctx.fillStyle = P.cream;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, w, 86);
  // paski jak na etykietach z lat 90.
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? P.lite : P.hi;
    ctx.fillRect(0, 86 + i * 6, w, 6);
  }
  ctx.fillStyle = P.cream;
  ctx.font = '700 44px "Silkscreen", monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 22, 46);
  ctx.fillStyle = P.dark;
  ctx.font = 'italic 38px "Instrument Serif", serif';
  ctx.fillText(subtitle, 22, 140);
}

function codeLines(ctx, lines, y0, w) {
  ctx.fillStyle = '#1d0b1e';
  ctx.fillRect(18, y0, w - 36, lines.length * 34 + 26);
  ctx.font = '22px "JetBrains Mono", monospace';
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => {
    ctx.fillStyle = l.startsWith(';') || l.startsWith('//') ? '#8a6a99' : P.dmg;
    ctx.fillText(l, 32, y0 + 14 + i * 34);
  });
}

export function labelRGBDS() {
  return canvasTexture(460, 400, (ctx, w, h) => {
    labelBase(ctx, w, h, P.dark, 'RGBDS', 'SM83 assembly');
    codeLines(ctx, ['; wait for VBlank', 'ld a, [rLY]', 'cp 144', 'jr c, WaitVBlank', 'ld [hl+], a'], 175, w);
  });
}

export function labelGBDK() {
  return canvasTexture(460, 400, (ctx, w, h) => {
    labelBase(ctx, w, h, P.mid, 'GBDK-2020', 'C language');
    codeLines(ctx, ['// tile background', 'set_bkg_data(0,n,t);', 'set_bkg_tiles(0,0,', '  20,18,map);', 'SHOW_BKG;'], 175, w);
  });
}

export function labelGBStudio(logoImg) {
  return canvasTexture(460, 400, (ctx, w, h) => {
    labelBase(ctx, w, h, P.hi, 'GB STUDIO', 'no code · 4.3.0');
    if (logoImg) {
      const s = Math.min((w - 60) / logoImg.width, 190 / logoImg.height);
      ctx.drawImage(logoImg, (w - logoImg.width * s) / 2, 180, logoImg.width * s, logoImg.height * s);
      return;
    }
    // bloczki zdarzeń
    const blocks = [
      ['Display Dialogue', P.mid, 0],
      ['If Variable', P.hi, 0],
      ['Change Scene', P.lite, 1],
      ['Call Script', P.mid, 0],
    ];
    ctx.textBaseline = 'middle';
    blocks.forEach(([t, c, ind], i) => {
      const x = 26 + ind * 34, y = 178 + i * 50;
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.roundRect(x, y, w - 52 - ind * 34, 40, 8);
      ctx.fill();
      ctx.fillStyle = P.cream;
      ctx.font = '600 22px "JetBrains Mono", monospace';
      ctx.fillText('▸ ' + t, x + 14, y + 21);
    });
  });
}
