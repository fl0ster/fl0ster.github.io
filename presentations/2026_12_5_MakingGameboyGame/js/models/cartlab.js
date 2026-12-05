// Slajd 4: kartridż rozłożony na obudowę i płytkę. Na płytce zawsze ROM, MBC i złącze
// (szyna CPU z biegnącymi impulsami), a w zależności od kroku pojawia się jeden moduł:
// banki MBC, bateria + SRAM, zegar RTC, wibracje, akcelerometr, kamera, sonar.
// Jednostka = 1 cm, współrzędne modułów są w układzie płytki (pcb).
import * as THREE from 'three';
import { createCartridge } from './cartridge.js';
import { canvasTexture, chip, labeledBox, metal, plastic, registerPart, rubber } from './common.js';
import { loadImage, recolor, GAME } from '../palette.js';

const BW = 5.0, BH = 5.8, BD = 0.1; // płytka
const FACE = BD / 2; // przednia powierzchnia płytki
const C = { dark: '#311031', mid: '#4a1063', hi: '#732973', lite: '#a563bd', cream: '#f3e6f7', hot: '#ff8fd0', pulse: '#ffd6ff' };

const damp = (dt, speed) => 1 - Math.exp(-dt * speed);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// podświetlenie chipa (materiały mogą być tablicą)
function setGlow(obj, intensity) {
  obj.traverse((m) => {
    if (!m.isMesh) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      if (!mat.emissive) continue;
      mat.emissive.set('#a563bd');
      mat.emissiveIntensity = intensity;
    }
  });
}
const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, toneMapped: false, depthWrite: false });

// ścieżki szyny: od złącza do ROM / MBC (i między MBC a ROM)
const BUS = [
  [[-2.25, -2.35], [-2.25, 0.85], [-1.7, 0.85], [-1.7, 1.05]],
  [[-1.95, -2.35], [-1.95, 0.7], [-0.7, 0.7], [-0.7, 1.05]],
  [[2.25, -2.35], [2.25, 0.85], [1.85, 0.85], [1.85, 1.1]],
  [[1.95, -2.35], [1.95, 0.7], [1.0, 0.7], [1.0, 1.1]],
  [[0.75, 1.6], [-0.1, 1.6]],
];

function pathPoint(path, u) {
  const segs = [];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    segs.push(l); total += l;
  }
  let d = u * total;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) {
      const k = segs[i] ? Math.min(1, d / segs[i]) : 0;
      return [path[i][0] + (path[i + 1][0] - path[i][0]) * k, path[i][1] + (path[i + 1][1] - path[i][1]) * k];
    }
    d -= segs[i];
  }
  return path[path.length - 1];
}

function boardTexture() {
  return canvasTexture(500, 580, (ctx, w, h) => {
    const px = (x) => ((x + BW / 2) / BW) * w;
    const py = (y) => (1 - (y + BH / 2) / BH) * h;
    ctx.fillStyle = '#1f5a3d';
    ctx.fillRect(0, 0, w, h);
    // drobne ścieżki w tle
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    ctx.strokeStyle = 'rgba(150, 214, 150, 0.18)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 40; i++) {
      let x = 60 + rnd() * (w - 120), y = 120 + rnd() * (h - 260);
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 3; k++) { if (k % 2) x += (rnd() - 0.5) * 90; else y += (rnd() - 0.5) * 90; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    // szyna
    ctx.strokeStyle = 'rgba(216, 194, 122, 0.75)';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    for (const p of BUS) {
      ctx.beginPath();
      p.forEach(([x, y], i) => (i ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y))));
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(240,240,230,0.7)';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText('CART-01 · A0–A15 D0–D7', 22, py(-2.05));
  });
}

function textTex(text, w = 256, h = 128, { bg = C.mid, fg = C.cream, border = C.lite, font = '700 34px "Silkscreen", monospace' } = {}) {
  return canvasTexture(w, h, (ctx) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = border; ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.fillStyle = fg; ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    String(text).split('\n').forEach((l, i, a) => ctx.fillText(l, w / 2, h / 2 + (i - (a.length - 1) / 2) * 36));
  });
}

function card(text, w, h) {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: textTex(text, 256, Math.round((256 * h) / w)), transparent: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide })
  );
}

// gruba strzałka (walec + stożek), kierunek i długość ustawiane co klatkę
function fatArrow(color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, depthTest: false });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 12), mat);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.36, 16), mat);
  shaft.renderOrder = tip.renderOrder = 6;
  g.add(shaft, tip);
  const up = new THREE.Vector3(0, 1, 0);
  g.userData.set = (dir, len) => {
    g.quaternion.setFromUnitVectors(up, dir.clone().normalize());
    const sl = Math.max(0.01, len - 0.36);
    shaft.scale.y = sl;
    shaft.position.y = sl / 2;
    tip.position.y = sl + 0.18;
  };
  return g;
}

function aaaTexture() {
  return canvasTexture(256, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, C.hi); g.addColorStop(0.5, C.lite); g.addColorStop(1, C.mid);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = C.cream; ctx.font = '700 30px "Silkscreen", monospace';
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('AAA', 0, 0);
    ctx.restore();
  });
}

function fishTexture() {
  // 16×8 pikseli, powiększone
  const rows = [
    '................',
    '.......###......',
    '..#..#######....',
    '..###########.#.',
    '..##########..#.',
    '..#..#######....',
    '.......###......',
    '................',
  ];
  return canvasTexture(128, 64, (ctx) => {
    rows.forEach((r, y) => [...r].forEach((ch, x) => {
      if (ch === '#') { ctx.fillStyle = C.hot; ctx.fillRect(x * 8, y * 8, 8, 8); }
    }));
    ctx.fillStyle = C.dark; ctx.fillRect(11 * 8, 3 * 8, 8, 8);
  }, { nearest: true });
}

/**
 * @param {object} o
 * @param {THREE.Texture} o.label  etykieta kartridża
 */
export function createCartLab({ label } = {}) {
  const root = new THREE.Group();
  root.name = 'cartlab';
  const rig = new THREE.Group(); // trzęsie się / przechyla (root ustawia stage3d)
  root.add(rig);

  // --- obudowa -----------------------------------------------------------------
  const shell = new THREE.Group();
  shell.add(createCartridge({ label, color: '#6f6b76' }));
  registerPart(root, 'shell', shell, [-3.9, 0.1, -2.2]);
  rig.add(shell);

  // --- płytka -----------------------------------------------------------------
  const pcb = new THREE.Group();
  const board = labeledBox(BW, BH, BD, plastic('#16432d'), boardTexture());
  pcb.add(board);
  // złącze: 32 styki
  const gold = metal('#d4ae5a', 0.25);
  const pinGeo = new THREE.BoxGeometry(0.09, 0.5, 0.02);
  for (let i = 0; i < 32; i++) {
    const p = new THREE.Mesh(pinGeo, gold);
    p.position.set((i - 15.5) * 0.14, -BH / 2 + 0.3, FACE + 0.01);
    pcb.add(p);
  }
  const rom = chip(2.0, 1.1, ['ROM', 'game']);
  rom.position.set(-1.1, 1.6, FACE);
  const mbc = chip(1.3, 1.0, ['MBC']);
  mbc.position.set(1.4, 1.6, FACE);
  pcb.add(rom, mbc);
  pcb.position.set(0, 0, -0.1);
  registerPart(root, 'pcb', pcb, [3.4, 0.1, 1.0]);
  rig.add(pcb);

  // impulsy na szynie
  const dotGeo = new THREE.SphereGeometry(0.065, 10, 8);
  const dots = [];
  BUS.forEach((path, pi) => {
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(dotGeo, glow(C.pulse));
      m.userData = { path, off: k / 3 + pi * 0.17, speed: pi === 4 ? 0.9 : 0.45 };
      pcb.add(m);
      dots.push(m);
    }
  });

  // --- moduły ----------------------------------------------------------------
  const modules = {};
  const mod = (name) => {
    const g = new THREE.Group();
    g.visible = false;
    g.scale.setScalar(0.0001);
    g.userData.k = 0;
    pcb.add(g);
    modules[name] = g;
    return g;
  };

  // MBC: bank 0 stały, w oknie $4000 przewijają się kolejne banki
  const mMbc = mod('mbc');
  const bank0 = card('BANK 0\n$0000', 1.5, 0.95);
  bank0.position.set(-1.1, 3.75, 0.2);
  mMbc.add(bank0);
  const banks = [1, 2, 3, 4, 5].map((n) => {
    const c = card(`BANK ${n}\n$4000`, 1.5, 0.95);
    mMbc.add(c);
    return c;
  });
  const winFrame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.7, 1.15)),
    new THREE.LineBasicMaterial({ color: C.hot, toneMapped: false })
  );
  winFrame.position.set(1.4, 3.75, 0.25);
  mMbc.add(winFrame);

  // bateria + SRAM
  const mBat = mod('battery');
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.2, 40), metal('#d8d6dc', 0.22));
  coin.rotation.x = Math.PI / 2;
  coin.position.set(-0.85, -0.9, FACE + 0.1);
  const coinTxt = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.6),
    new THREE.MeshBasicMaterial({ map: textTex('CR2025\n+', 256, 128, { bg: 'rgba(0,0,0,0)', border: 'rgba(0,0,0,0)', fg: '#3a3640', font: '700 30px "JetBrains Mono", monospace' }), transparent: true, depthWrite: false })
  );
  coinTxt.position.set(-0.85, -0.9, FACE + 0.21);
  const sram = chip(1.3, 0.85, ['SRAM', '8 KB']);
  sram.position.set(0.95, -0.9, FACE);
  mBat.add(coin, coinTxt, sram);
  const batRing = new THREE.Mesh(new THREE.RingGeometry(0.82, 0.9, 48), glow(C.hot));
  batRing.position.set(-0.85, -0.9, FACE + 0.22);
  mBat.add(batRing);
  const batDots = [0, 1, 2].map(() => { const d = new THREE.Mesh(dotGeo, glow(C.hot)); mBat.add(d); return d; });

  // zegar RTC: kwarc + tarcza
  const mRtc = mod('rtc');
  const xtal = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.7, 4, 16), metal('#c9c3b5', 0.2));
  xtal.rotation.z = Math.PI / 2;
  xtal.position.set(-1.0, -1.85, FACE + 0.16);
  const rtcChip = chip(1.0, 0.7, ['RTC']);
  rtcChip.position.set(0.6, -1.85, FACE);
  mRtc.add(xtal, rtcChip);
  const clockCanvasTex = canvasTexture(256, 256, () => {});
  const clockFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 2.1),
    new THREE.MeshBasicMaterial({ map: clockCanvasTex, transparent: true, toneMapped: false, depthWrite: false })
  );
  clockFace.position.set(0, -0.2, 0.45);
  mRtc.add(clockFace);
  const drawClock = (t) => {
    const c = clockCanvasTex.userData.canvas;
    const ctx = c.getContext('2d');
    const w = c.width, R = w / 2 - 10;
    const hourA = t * 0.8; // pełny obrót wskazówki godzinowej ≈ 7,9 s = 12 h
    const day = Math.floor(hourA / (Math.PI * 2)) % 2 === 0;
    ctx.clearRect(0, 0, w, w);
    ctx.save(); ctx.translate(w / 2, w / 2);
    ctx.fillStyle = day ? C.cream : C.dark;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 8; ctx.strokeStyle = C.lite; ctx.stroke();
    // słońce / księżyc
    ctx.fillStyle = day ? '#f7c948' : '#e8e2f0';
    ctx.beginPath(); ctx.arc(0, -R * 0.45, 26, 0, Math.PI * 2); ctx.fill();
    if (!day) { ctx.fillStyle = C.dark; ctx.beginPath(); ctx.arc(12, -R * 0.45 - 8, 22, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = day ? C.mid : C.lite;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.lineWidth = i % 3 ? 4 : 8;
      ctx.beginPath(); ctx.moveTo(Math.sin(a) * R * 0.8, -Math.cos(a) * R * 0.8); ctx.lineTo(Math.sin(a) * R * 0.92, -Math.cos(a) * R * 0.92); ctx.stroke();
    }
    const hand = (a, len, wid, col) => {
      ctx.strokeStyle = col; ctx.lineWidth = wid; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a) * len, -Math.cos(a) * len); ctx.stroke();
    };
    hand(hourA, R * 0.5, 12, day ? C.dark : C.cream);
    hand(hourA * 12, R * 0.75, 6, C.hot);
    ctx.fillStyle = C.hot; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    clockCanvasTex.needsUpdate = true;
  };

  // wibracje: silnik z mimośrodem + bateria AAA
  const mRum = mod('rumble');
  const aaa = new THREE.Group();
  const aaaBody = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 3.0, 28), new THREE.MeshStandardMaterial({ map: aaaTexture(), roughness: 0.4, metalness: 0.2 }));
  const aaaCap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 16), metal('#d8d6dc'));
  aaaCap.position.y = 1.55;
  aaa.add(aaaBody, aaaCap);
  aaa.rotation.z = Math.PI / 2;
  aaa.position.set(0, -1.75, FACE + 0.35);
  const motor = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 24), metal('#b9b6c0', 0.3));
  can.rotation.z = Math.PI / 2;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 8), metal('#e0dde6', 0.2));
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.6;
  const weight = new THREE.Group();
  const wMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 24, 1, false, 0, Math.PI), metal('#d4ae5a', 0.3));
  wMesh.rotation.z = Math.PI / 2;
  weight.add(wMesh);
  weight.position.x = 0.75;
  motor.add(can, shaft, weight);
  motor.scale.setScalar(1.6);
  motor.position.set(-0.6, -0.35, FACE + 0.55);
  mRum.add(aaa, motor);
  const buzz = [0, 1, 2].map((i) => {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.56, 40, 1, -0.7, 1.4), glow(C.hot, 0));
    r.position.set(0.7, -0.35, FACE + 0.6);
    r.userData.i = i;
    mRum.add(r);
    return r;
  });
  let weightAngle = 0;

  // akcelerometr: chip + strzałki składowych grawitacji + kulka na „torze”
  const mAcc = mod('accel');
  const acc = chip(1.0, 1.0, ['ACC', '2 axes']);
  acc.position.set(0, -1.0, FACE);
  mAcc.add(acc);
  const arrowX = fatArrow(C.hot);
  const arrowY = fatArrow(C.lite);
  arrowX.position.set(0, -1.0, FACE + 0.4);
  arrowY.position.set(0, -1.0, FACE + 0.4);
  mAcc.add(arrowX, arrowY);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 0.06), metal('#b9b6c0', 0.3));
  rail.position.set(0, 0.25, FACE + 0.1);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 16), plastic(C.hot, { roughness: 0.3, clearcoat: 0.8 }));
  ball.position.set(0, 0.5, FACE + 0.15);
  mAcc.add(rail, ball);
  const ballS = { x: 0, v: 0 };

  // kamera: obrotowe „oko” na górze + błysk + wyjeżdżająca fotka
  const mCam = mod('camera');
  const eye = new THREE.Group();
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.5, 20), plastic('#8d8a96'));
  neck.position.y = -0.85;
  const ballEye = new THREE.Mesh(new THREE.SphereGeometry(0.95, 32, 24), plastic('#c9c6d0', { roughness: 0.35 }));
  const lensRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 12, 32), plastic('#2a2730'));
  lensRim.position.z = 0.85;
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32), new THREE.MeshPhysicalMaterial({ color: '#1a1030', roughness: 0.05, clearcoat: 1, metalness: 0.3 }));
  lens.position.z = 0.87;
  const head = new THREE.Group();
  head.add(ballEye, lensRim, lens);
  eye.add(neck, head);
  eye.position.set(0, BH / 2 + 1.0, 0.1);
  mCam.add(eye);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
  flash.scale.set(3, 3, 1);
  flash.position.z = 1.1;
  head.add(flash);
  const flashLight = new THREE.PointLight('#ffffff', 0, 12);
  flashLight.position.z = 1.4;
  head.add(flashLight);
  const photoTex = canvasTexture(144, 136, (ctx, w, h) => { ctx.fillStyle = C.cream; ctx.fillRect(0, 0, w, h); }, { nearest: true });
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.27), new THREE.MeshBasicMaterial({ map: photoTex, transparent: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }));
  photo.renderOrder = 4;
  mCam.add(photo);
  loadImage(GAME('mage_1_1_bg.png')).then((img) => {
    const src = recolor(img, 'dmg');
    const ctx = photoTex.userData.canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = C.cream; ctx.fillRect(0, 0, 144, 136);
    ctx.drawImage(src, 16, 16, 128, 112, 8, 8, 128, 112); // wycinek 128×112 jak z Game Boy Camera
    photoTex.needsUpdate = true;
  }).catch(() => {});

  // sonar: kabel w dół do pływaka, fale w głąb, ryby na echu
  const mSon = mod('sonar');
  const puckY = -6.1;
  const cable = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -BH / 2, FACE), new THREE.Vector3(0.7, -3.8, 0.5),
      new THREE.Vector3(-0.5, -4.9, 0.5), new THREE.Vector3(0, puckY + 0.25, 0.3),
    ]), 40, 0.05, 8),
    rubber('#2a2730')
  );
  const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.45, 0.35, 32), plastic(C.hi));
  puck.position.set(0, puckY, 0.3);
  mSon.add(cable, puck);
  const waves = [0, 1, 2, 3].map((i) => {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.64, 48), glow(C.pulse, 0));
    r.material.side = THREE.DoubleSide;
    r.rotation.x = -Math.PI / 2;
    r.userData.i = i;
    mSon.add(r);
    return r;
  });
  const fishTex = fishTexture();
  const fish = [[1.3, -8.3], [-1.1, -7.6]].map(([x, y]) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fishTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    s.scale.set(1.0, 0.5, 1);
    s.position.set(x, y, 0.3);
    mSon.add(s);
    return s;
  });

  // --- animacja ----------------------------------------------------------------
  let last = null;
  root.userData.update = (t, mode = 'bus') => {
    const dt = last == null ? 0 : Math.min(0.05, Math.max(0, t - last));
    last = t;

    // moduły: tylko bieżący widoczny
    for (const [name, g] of Object.entries(modules)) {
      const goal = name === mode ? 1 : 0;
      g.userData.k += (goal - g.userData.k) * damp(dt, goal ? 4 : 7);
      const k = g.userData.k;
      g.visible = k > 0.01;
      g.scale.setScalar(Math.max(0.0001, 1 - (1 - k) ** 3));
    }
    const K = (n) => modules[n].userData.k;

    // szyna
    const busBoost = mode === 'bus' ? 1 : 0.55;
    for (const d of dots) {
      const u = (t * d.userData.speed + d.userData.off) % 1;
      const [x, y] = pathPoint(d.userData.path, u);
      d.position.set(x, y, FACE + 0.03);
      d.material.opacity = busBoost * Math.sin(u * Math.PI) ** 0.5;
    }

    // MBC: co 1,2 s następny bank wskakuje do okna
    if (modules.mbc.visible) {
      const T = 1.2, N = banks.length;
      const c = Math.floor(t / T), e = smooth(0.65, 1, (t / T) % 1);
      banks.forEach((b, j) => {
        const re = ((((j - c) % N) + N) % N) - e;
        if (re >= 0) {
          b.position.set(1.4 + re * 0.18, 3.75 + re * 0.2, 0.2 - re * 0.32);
          b.material.opacity = Math.max(0.12, 1 - re * 0.28);
        } else {
          b.position.set(1.4 - re * 1.8, 3.75 - re * 0.3, 0.2 - re * 0.4);
          b.material.opacity = 1 + re;
        }
        b.renderOrder = 10 - Math.round(Math.max(0, re));
      });
      winFrame.material.opacity = 1;
      setGlow(mbc, 0.25 + 0.25 * Math.sin(t * 6) * K('mbc'));
    } else setGlow(mbc, 0);

    // bateria → SRAM
    if (modules.battery.visible) {
      const p = (t * 0.8) % 1;
      batRing.scale.setScalar(1 + p * 0.8);
      batRing.material.opacity = (1 - p) * 0.9;
      batDots.forEach((d, i) => {
        const u = (t * 0.6 + i / 3) % 1;
        d.position.set(-0.05 + u * 0.5, -0.9 + Math.sin(u * Math.PI) * 0.25, FACE + 0.3);
        d.material.opacity = Math.sin(u * Math.PI);
      });
    }

    // zegar
    if (modules.rtc.visible) drawClock(t);

    // wibracje: seriami co 1,6 s, jak uderzenia kulki
    const burst = Math.max(0, 1 - ((t % 1.6) / 0.5));
    const rum = K('rumble') * burst;
    weightAngle += dt * (4 + 60 * burst);
    weight.rotation.x = weightAngle;
    buzz.forEach((r) => {
      const p = ((t * 2.2 + r.userData.i / 3) % 1);
      r.scale.setScalar(1 + p * 1.6);
      r.material.opacity = burst * (1 - p);
    });

    // akcelerometr: powolny przechył
    const acK = K('accel');
    const tiltZ = acK * 0.26 * Math.sin(t * 0.9);
    const tiltX = acK * 0.16 * Math.sin(t * 0.63 + 1);

    rig.position.set(rum * 0.12 * Math.sin(t * 91), rum * 0.08 * Math.sin(t * 77 + 1), 0);
    rig.rotation.set(tiltX, 0, tiltZ + rum * 0.04 * Math.sin(t * 83));

    if (modules.accel.visible) {
      // grawitacja w układzie płytki
      pcb.updateWorldMatrix(true, false);
      const q = new THREE.Quaternion();
      pcb.getWorldQuaternion(q);
      const g = new THREE.Vector3(0, -1, 0).applyQuaternion(q.invert());
      const setArrow = (a, dir, v) => a.userData.set(dir.clone().multiplyScalar(Math.sign(v) || 1), 0.4 + Math.abs(v) * 2.2);
      setArrow(arrowX, new THREE.Vector3(1, 0, 0), g.x);
      setArrow(arrowY, new THREE.Vector3(0, 1, 0), g.y);
      // kulka toczy się po torze zgodnie z przechyłem
      ballS.v += g.x * 9 * dt;
      ballS.v *= 1 - Math.min(1, dt * 1.2);
      ballS.x += ballS.v * dt;
      if (Math.abs(ballS.x) > 1.5) { ballS.x = Math.sign(ballS.x) * 1.5; ballS.v *= -0.45; }
      ball.position.x = ballS.x;
      ball.rotation.z = -ballS.x / 0.22;
    }

    // kamera: oko się rozgląda, co 4 s błysk i wyjeżdża fotka
    if (modules.camera.visible) {
      head.rotation.y = 0.9 * Math.sin(t * 0.7);
      head.rotation.x = 0.15 * Math.sin(t * 0.5);
      const ph = t % 4;
      const f = ph < 0.35 ? 1 - ph / 0.35 : 0;
      flash.material.opacity = f;
      flashLight.intensity = f * 40;
      const out = smooth(0.4, 1.3, ph) * (1 - smooth(3.5, 3.95, ph));
      photo.position.set(1.2 + out * 2.6, BH / 2 + 1.0 - out * 2.2, 0.5 + out * 0.3);
      photo.rotation.z = -0.12 * out;
      photo.scale.setScalar(0.15 + out * 0.85);
      photo.material.opacity = out;
    }

    // sonar: fale w dół, ryby świecą, gdy fala do nich dotrze
    if (modules.sonar.visible) {
      const pos = [];
      waves.forEach((r) => {
        const p = (t * 0.45 + r.userData.i / 4) % 1;
        const y = puckY - 0.3 - p * 3.4;
        r.position.set(0, y, 0.3);
        r.scale.setScalar(1 + p * 2.6);
        r.material.opacity = (1 - p) * 0.9;
        pos.push(y);
      });
      fish.forEach((s) => {
        const hit = Math.max(...pos.map((y) => Math.exp(-((y - s.position.y) ** 2) / 0.08)));
        s.material.opacity = Math.max(s.material.opacity * (1 - dt * 1.5), hit);
      });
    }
  };
  return root;
}
