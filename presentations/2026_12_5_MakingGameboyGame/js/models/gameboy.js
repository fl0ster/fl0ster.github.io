// Proceduralny Game Boy (DMG / Pocket / Light / Color) złożony z osobnych części,
// tak żeby dało się go „rozłożyć” na slajdzie o ograniczeniach sprzętowych.
import * as THREE from 'three';
import {
  roundedShape, roundedSlab, plastic, rubber, metal, canvasTexture, chip,
  dpad, roundButton, pillButton, grille, registerPart,
} from './common.js';
import { createCartridge, CART_SIZE } from './cartridge.js';

export const VARIANTS = {
  dmg: {
    w: 9, h: 14.8, d: 3.2, radii: { tl: 0.45, tr: 0.45, br: 2.4, bl: 0.45 },
    color: '#cac6c0',
    bezel: { w: 7.7, h: 6.3, y: 3.35, radii: { tl: 0.3, tr: 0.3, br: 1.1, bl: 0.3 }, color: '#56556a' },
    lcd: { w: 4.7, x: 0.25, y: 3.25 }, led: [-3.15, 3.7], stripes: true,
    dpad: [-2.45, -2.4, 2.05], B: [1.75, -2.95], A: [3.25, -2.3], abR: 0.52, abColor: '#8e2152',
    ss: [-0.75, 0.65, -5.05], speaker: [2.75, -5.5], grilleN: 6, cart: true, battery: true,
  },
  pocket: {
    w: 7.75, h: 12.7, d: 2.5, radii: { tl: 0.4, tr: 0.4, br: 2.0, bl: 0.4 },
    color: '#b9bcc4',
    bezel: { w: 6.9, h: 6.0, y: 2.85, radii: { tl: 0.3, tr: 0.3, br: 1.0, bl: 0.3 }, color: '#383944' },
    lcd: { w: 4.8, x: 0.15, y: 2.8 }, led: [-2.95, 3.3], stripes: false,
    dpad: [-2.05, -2.25, 1.8], B: [1.55, -2.7], A: [2.85, -2.1], abR: 0.46, abColor: '#7c7f8c',
    ss: [-0.65, 0.55, -4.35], speaker: [2.25, -4.75], grilleN: 5, cart: true,
  },
  light: {
    w: 7.9, h: 13.5, d: 2.9, radii: { tl: 0.4, tr: 0.4, br: 2.0, bl: 0.4 },
    color: '#d2b86f',
    bezel: { w: 6.9, h: 6.2, y: 3.15, radii: { tl: 0.3, tr: 0.3, br: 1.0, bl: 0.3 }, color: '#2d2b33' },
    lcd: { w: 4.8, x: 0.15, y: 3.1 }, led: [-2.95, 3.6], stripes: false,
    dpad: [-2.05, -2.35, 1.8], B: [1.55, -2.8], A: [2.85, -2.2], abR: 0.46, abColor: '#8b7445',
    ss: [-0.65, 0.55, -4.6], speaker: [2.25, -5.05], grilleN: 5, cart: true,
  },
  color: {
    w: 7.85, h: 13.3, d: 2.75, radii: { tl: 0.55, tr: 0.55, br: 1.6, bl: 1.6 },
    color: '#4c3a8f',
    bezel: { w: 7.15, h: 6.0, y: 3.05, radii: { tl: 0.35, tr: 0.35, br: 1.3, bl: 1.3 }, color: '#18171d' },
    lcd: { w: 4.5, x: 0.15, y: 3.2 }, led: [-2.95, 3.65], stripes: false,
    dpad: [-2.15, -2.35, 1.8], B: [1.6, -2.75], A: [2.95, -2.15], abR: 0.47, abColor: '#2c2a33',
    ss: [-0.65, 0.55, -4.65], speaker: [2.3, -5.0], grilleN: 4, cart: true,
  },
};

function pcbTexture() {
  return canvasTexture(420, 700, (ctx, w, h) => {
    ctx.fillStyle = '#1f5a3d';
    ctx.fillRect(0, 0, w, h);
    // ścieżki
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    ctx.strokeStyle = 'rgba(150, 214, 150, 0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 70; i++) {
      let x = rnd() * w, y = rnd() * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        if (k % 2) x += (rnd() - 0.5) * 160; else y += (rnd() - 0.5) * 160;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = '#d8c27a';
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(240,240,230,0.75)';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('DMG-CPU-01', 24, h - 30);
    ctx.fillText('© 1989', w - 110, h - 30);
  });
}

function batteryTexture() {
  return canvasTexture(256, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#732973'); g.addColorStop(0.5, '#a563bd'); g.addColorStop(1, '#4a1063');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f3e6f7';
    ctx.font = '700 30px "Silkscreen", monospace';
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AA', 0, 0);
    ctx.restore();
  });
}

/**
 * Like roundedSlab, but with a notch cut down from the top edge (the cartridge bay).
 * The bevel grows the outline by b, so the notch is cut b wider/deeper to end up at bay size.
 */
function notchedSlab(w, h, d, radii, b, bay) {
  const r = (k) => Math.max(0, (radii[k] ?? 0) - b);
  const tl = r('tl'), tr = r('tr'), br = r('br'), bl = r('bl');
  const x0 = -w / 2 + b, x1 = w / 2 - b, y0 = -h / 2 + b, y1 = h / 2 - b;
  const nx = bay.w / 2 + b, ny = bay.bottom - b, nr = 0.35;
  const s = new THREE.Shape();
  s.moveTo(x0 + bl, y0);
  s.lineTo(x1 - br, y0);
  if (br > 0) s.absarc(x1 - br, y0 + br, br, -Math.PI / 2, 0, false);
  s.lineTo(x1, y1 - tr);
  if (tr > 0) s.absarc(x1 - tr, y1 - tr, tr, 0, Math.PI / 2, false);
  s.lineTo(nx, y1);
  s.lineTo(nx, ny + nr);
  s.absarc(nx - nr, ny + nr, nr, 0, -Math.PI / 2, true);
  s.lineTo(-nx + nr, ny);
  s.absarc(-nx + nr, ny + nr, nr, -Math.PI / 2, -Math.PI, true);
  s.lineTo(-nx, y1);
  s.lineTo(x0 + tl, y1);
  if (tl > 0) s.absarc(x0 + tl, y1 - tl, tl, Math.PI / 2, Math.PI, false);
  s.lineTo(x0, y0 + bl);
  if (bl > 0) s.absarc(x0 + bl, y0 + bl, bl, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.001, d - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 20,
  });
  g.translate(0, 0, b);
  g.computeVertexNormals();
  return g;
}

function stickerTexture() {
  return canvasTexture(460, 110, (ctx, w, h) => {
    ctx.fillStyle = '#d9d6cf';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#7d7a86';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#3a3640';
    ctx.textBaseline = 'middle';
    ctx.font = '700 26px "Silkscreen", monospace';
    ctx.fillText('GAME BOY', 22, h / 2 - 16);
    ctx.font = '600 17px "JetBrains Mono", monospace';
    ctx.fillText('MODEL NO. DMG-01', 22, h / 2 + 18);
    ctx.textAlign = 'right';
    ctx.fillText('DC 6V  0.7W', w - 22, h / 2 - 16);
    ctx.fillText('MADE IN JAPAN', w - 22, h / 2 + 18);
  });
}

/**
 * @param {object} o
 * @param {string} o.variant    dmg | pocket | light | color
 * @param {THREE.Texture} o.screen  tekstura ekranu (GBScreen.texture)
 * @param {boolean} o.internals  czy budować wnętrze (PCB, chipy, baterie)
 * @param {THREE.Texture} o.cartLabel  etykieta kartridża
 */
export function createGameBoy({ variant = 'dmg', screen, internals = false, cartLabel, cartColor } = {}) {
  const V = VARIANTS[variant];
  const root = new THREE.Group();
  root.name = 'gameboy-' + variant;
  const { w, h, d } = V;
  const half = d / 2;

  // --- obudowa: przód i tył ------------------------------------------------
  const front = new THREE.Group();
  const frontShell = new THREE.Mesh(roundedSlab(w, h, half, V.radii, 0.16), plastic(V.color));
  front.add(frontShell);
  const zf = half; // powierzchnia przodu

  // ramka ekranu
  const bz = V.bezel;
  const bezelGeo = new THREE.ExtrudeGeometry(roundedShape(bz.w, bz.h, bz.radii), { depth: 0.05, bevelEnabled: false, curveSegments: 18 });
  const bezel = new THREE.Mesh(bezelGeo, plastic(bz.color, { roughness: 0.3, clearcoat: 0.8 }));
  bezel.position.set(0, bz.y, zf);
  front.add(bezel);

  if (V.stripes) {
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(bz.w - 0.9, 0.06, 0.01), new THREE.MeshBasicMaterial({ color: '#7a2a6b' }));
    const s2 = s1.clone(); s2.material = new THREE.MeshBasicMaterial({ color: '#33468f' });
    s1.position.set(0, bz.y + bz.h / 2 - 0.32, zf + 0.07);
    s2.position.set(0, bz.y + bz.h / 2 - 0.44, zf + 0.07);
    front.add(s1, s2);
  }

  // dioda zasilania
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshStandardMaterial({ color: '#ff3355', emissive: '#ff2244', emissiveIntensity: 2.2 }));
  led.position.set(V.led[0], V.led[1], zf + 0.05);
  led.scale.z = 0.5;
  front.add(led);

  // przyciski
  const dp = dpad(V.dpad[2]);
  dp.position.set(V.dpad[0], V.dpad[1], zf);
  front.add(dp);
  const bB = roundButton(V.abR, V.abColor);
  bB.position.x = V.B[0]; bB.position.y = V.B[1]; bB.position.z += zf;
  const bA = roundButton(V.abR, V.abColor);
  bA.position.x = V.A[0]; bA.position.y = V.A[1]; bA.position.z += zf;
  front.add(bA, bB);
  for (const x of [V.ss[0], V.ss[1]]) {
    const p = pillButton(0.5, 0.13, '#7b7a86');
    p.position.set(x, V.ss[2], zf + 0.03);
    p.rotation.y = 0; p.rotation.x = 0;
    const holder = new THREE.Group();
    holder.add(p);
    holder.rotation.z = 0.45;
    holder.position.set(0, 0, 0);
    p.position.set(0, 0, 0);
    holder.position.set(x, V.ss[2], zf + 0.04);
    front.add(holder);
  }
  const gr = grille(V.grilleN, 1.5, 0.45);
  gr.position.set(V.speaker[0], V.speaker[1], zf + 0.005);
  front.add(gr);

  registerPart(root, 'front', front, [0, 0, 5.5]);
  root.add(front);

  // Back: the cartridge sits in a bay cut into the back shell, open at the top edge
  // (the cart slides in from the top), with its label flush with the back surface.
  const { w: cw, h: ch } = CART_SIZE;
  const cy = h / 2 - ch / 2 - 0.1; // cart top edge just below the top of the case
  const bay = V.cart ? { w: cw + 0.3, bottom: cy - ch / 2 + 0.25 } : null; // lower lip hides the connector end
  const back = new THREE.Group();
  const backShell = new THREE.Mesh(
    bay ? notchedSlab(w, h, half, V.radii, 0.16, bay) : roundedSlab(w, h, half, V.radii, 0.16),
    plastic(V.color)
  );
  backShell.position.z = -half;
  back.add(backShell);
  const zb = -half; // back surface
  const doorH = h * 0.36, doorY = -h * 0.22, doorW = w * 0.72;
  if (bay) {
    // dark floor of the bay, visible around the cart and when the cart is pulled out
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(bay.w, h / 2 - bay.bottom),
      new THREE.MeshStandardMaterial({ color: '#2a2630', roughness: 0.85, side: THREE.DoubleSide })
    );
    floor.rotation.y = Math.PI;
    floor.position.set(0, (h / 2 + bay.bottom) / 2, zb + 0.97);
    back.add(floor);
    // edge connector at the bottom of the bay
    const conn = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.6, 0.35, 0.5), new THREE.MeshStandardMaterial({ color: '#1b1820', roughness: 0.9 }));
    conn.position.set(0, bay.bottom + 0.18, zb + 0.7);
    back.add(conn);
    // model sticker between the bay and the battery door
    const top = doorY + doorH / 2;
    const sh = Math.min(1.1, bay.bottom - top - 0.45);
    if (sh > 0.4) {
      const sticker = new THREE.Mesh(new THREE.PlaneGeometry(4.6, sh), new THREE.MeshStandardMaterial({ map: stickerTexture(), roughness: 0.8 }));
      sticker.rotation.y = Math.PI;
      sticker.position.set(0, (bay.bottom + top) / 2, zb - 0.004);
      back.add(sticker);
    }
  }
  // battery door with a grip and a ▼ "slide down" arrow
  const doorMat = plastic(V.color, { roughness: 0.6 });
  const door = new THREE.Mesh(roundedSlab(doorW, doorH, 0.08, { tl: 0.3, tr: 0.3, br: 0.3, bl: 0.3 }, 0.03), doorMat);
  door.position.set(0, doorY, zb - 0.06);
  back.add(door);
  const ridgeGeo = new THREE.BoxGeometry(doorW * 0.45, 0.07, 0.05);
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(ridgeGeo, doorMat);
    r.position.set(0, doorY + doorH / 2 - 0.55 - i * 0.2, zb - 0.08);
    back.add(r);
  }
  const arrow = new THREE.Shape();
  arrow.moveTo(-0.3, 0); arrow.lineTo(0.3, 0); arrow.lineTo(0, -0.35); arrow.lineTo(-0.3, 0);
  const arrowMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(arrow, { depth: 0.03, bevelEnabled: false }), plastic(new THREE.Color(V.color).multiplyScalar(0.8)));
  arrowMesh.rotation.y = Math.PI;
  arrowMesh.position.set(0, doorY + doorH / 2 - 1.95, zb - 0.07);
  back.add(arrowMesh);
  // screws: beside the cart bay and at mid height
  const screwGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.04, 20);
  const screwMat = metal('#8d8a96', 0.45);
  const sx = Math.min(w / 2 - 0.65, (bay ? bay.w / 2 : w * 0.3) + 0.75);
  for (const [x, y] of [[-sx, h / 2 - 1.2], [sx, h / 2 - 1.2], [-sx, doorY + doorH / 2 + 0.5], [sx, doorY + doorH / 2 + 0.5]]) {
    const s = new THREE.Mesh(screwGeo, screwMat);
    s.rotation.x = Math.PI / 2;
    s.position.set(x, y, zb - 0.005);
    back.add(s);
  }
  registerPart(root, 'back', back, [0, 0, -8.5]);
  root.add(back);

  // --- LCD -------------------------------------------------------------------
  const lw = V.lcd.w, lh = (lw * 144) / 160;
  const lcd = new THREE.Group();
  const lcdMat = new THREE.MeshBasicMaterial({ map: screen, toneMapped: false });
  const lcdMesh = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), lcdMat);
  lcd.add(lcdMesh);
  // moduł LCD: cienka płytka wyraźnie za matrycą i wyraźnie przed ramką (bez z-fightingu)
  const lcdBack = new THREE.Mesh(new THREE.BoxGeometry(lw + 0.4, lh + 0.4, 0.05), new THREE.MeshStandardMaterial({ color: '#2a2732', roughness: 0.5 }));
  lcdBack.position.z = -0.035;
  lcd.add(lcdBack);
  lcd.position.set(V.lcd.x, V.lcd.y, zf + 0.13);
  lcd.userData.screenMesh = lcdMesh;
  registerPart(root, 'lcd', lcd, [0, 0.8, 9.5]);
  lcd.userData.hlScale = 1.7;
  root.add(lcd);

  // szybka
  const glass = new THREE.Mesh(
    new THREE.ExtrudeGeometry(roundedShape(bz.w, bz.h, bz.radii), { depth: 0.01, bevelEnabled: false, curveSegments: 18 }),
    new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.08, roughness: 0.05, clearcoat: 1, depthWrite: false })
  );
  glass.position.set(0, bz.y, zf + 0.17);
  front.add(glass);

  // --- kartridż w slocie z tyłu ---------------------------------------------
  if (V.cart) {
    const cart = createCartridge({ label: cartLabel, color: cartColor || '#6f6b76' });
    const cartHolder = new THREE.Group();
    cart.rotation.y = Math.PI; // label faces the back, as on a real Game Boy
    cartHolder.add(cart);
    // inside the bay: label side almost flush with the back surface, nothing sticks out
    cartHolder.position.set(0, cy, -half + 0.52);
    registerPart(root, 'cart', cartHolder, [0, 3.2, -5.5]);
    root.add(cartHolder);
  }

  // --- wnętrze ---------------------------------------------------------------
  if (internals) {
    const pcb = new THREE.Group();
    const pw = w - 1.0, ph = h - 1.4;
    const ptex = pcbTexture();
    ptex.repeat.set(1 / pw, 1 / ph);
    ptex.offset.set(0.5, 0.5);
    const shrinkR = (r) => Math.max(0.1, r - 0.5);
    const board = new THREE.Mesh(
      new THREE.ExtrudeGeometry(
        roundedShape(pw, ph, { tl: shrinkR(V.radii.tl), tr: shrinkR(V.radii.tr), br: shrinkR(V.radii.br), bl: shrinkR(V.radii.bl) }),
        { depth: 0.12, bevelEnabled: false, curveSegments: 16 }
      ),
      [new THREE.MeshStandardMaterial({ map: ptex, roughness: 0.6 }), plastic('#16432d')]
    );
    board.position.z = -0.06;
    pcb.add(board);
    pcb.position.set(0, -0.3, 0.2);
    registerPart(root, 'pcb', pcb, [0, 0, 0]);
    root.add(pcb);

    const mk = (name, ww, hh, lines, x, y, explode) => {
      const c = chip(ww, hh, lines);
      c.position.set(x, y, 0.27);
      registerPart(root, name, c, explode);
      root.add(c);
      return c;
    };
    mk('cpu', 2.0, 2.0, ['SM83', 'DMG-CPU', '4.19 MHz'], 0, -1.2, [0, 0, 2.2]);
    mk('wram', 1.9, 0.9, ['WRAM', '8 KB'], -2.0, 1.6, [-0.6, 0.5, 2.2]);
    mk('vram', 1.9, 0.9, ['VRAM', '8 KB'], 2.0, 1.6, [0.6, 0.5, 2.2]);

    const spk = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.6, 0.35, 32), metal('#8d8a96', 0.4));
    cone.rotation.x = Math.PI / 2;
    const mag = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 24), rubber('#2a2730'));
    mag.rotation.x = Math.PI / 2; mag.position.z = -0.25;
    spk.add(cone, mag);
    spk.position.set(V.speaker[0] - 0.2, V.speaker[1] + 0.3, 0.75);
    registerPart(root, 'speaker', spk, [3.4, -1.6, 2.6]);
    root.add(spk);

    if (V.battery) {
      const bat = new THREE.Group();
      const tex = batteryTexture();
      for (let i = 0; i < 4; i++) {
        const cell = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 4.6, 28), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.2 }));
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 16), metal('#d8d6dc'));
        const dir = i % 2 ? -1 : 1;
        cap.position.y = dir * 2.38;
        cell.add(body, cap);
        cell.position.x = (i - 1.5) * 1.42;
        bat.add(cell);
      }
      bat.position.set(0, -3.3, -0.85);
      registerPart(root, 'battery', bat, [0, -0.5, -5.0]);
      root.add(bat);
    }
  }

  root.userData.variant = variant;
  root.userData.size = { w, h, d };
  return root;
}
