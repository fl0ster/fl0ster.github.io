// Wspólne helpery do proceduralnych modeli (jednostka = 1 cm).
import * as THREE from 'three';

/** Prostokąt z niezależnymi promieniami narożników, wyśrodkowany w (0,0). */
export function roundedShape(w, h, r = {}) {
  const tl = r.tl ?? 0, tr = r.tr ?? 0, br = r.br ?? 0, bl = r.bl ?? 0;
  const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
  const s = new THREE.Shape();
  s.moveTo(x0 + bl, y0);
  s.lineTo(x1 - br, y0);
  if (br > 0) s.absarc(x1 - br, y0 + br, br, -Math.PI / 2, 0, false);
  s.lineTo(x1, y1 - tr);
  if (tr > 0) s.absarc(x1 - tr, y1 - tr, tr, 0, Math.PI / 2, false);
  s.lineTo(x0 + tl, y1);
  if (tl > 0) s.absarc(x0 + tl, y1 - tl, tl, Math.PI / 2, Math.PI, false);
  s.lineTo(x0, y0 + bl);
  if (bl > 0) s.absarc(x0 + bl, y0 + bl, bl, Math.PI, Math.PI * 1.5, false);
  return s;
}

/**
 * Bryła z zaokrąglonymi krawędziami: obrys w×h, grubość d, od z=0 do z=d.
 * b = promień fazki.
 */
export function roundedSlab(w, h, d, radii = {}, b = 0.12, curveSegments = 20) {
  const shrink = (v) => Math.max(0, v - b);
  const shape = roundedShape(w - 2 * b, h - 2 * b, {
    tl: shrink(radii.tl ?? 0), tr: shrink(radii.tr ?? 0), br: shrink(radii.br ?? 0), bl: shrink(radii.bl ?? 0),
  });
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, d - 2 * b),
    bevelEnabled: b > 0,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 4,
    curveSegments,
  });
  g.translate(0, 0, b);
  g.computeVertexNormals();
  return g;
}

export function plastic(color, opts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.48,
    metalness: 0,
    clearcoat: 0.25,
    clearcoatRoughness: 0.5,
    ...opts,
  });
}

export function rubber(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0 });
}

export function metal(color, roughness = 0.3) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 1 });
}

/** Tekstura z canvasa (rysowana funkcją draw(ctx, w, h)). */
export function canvasTexture(w, h, draw, { nearest = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  t.userData.canvas = c;
  return t;
}

/** Kostka z teksturą tylko na przedniej ścianie (+z). */
export function labeledBox(w, h, d, bodyMat, faceTex) {
  const face = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.6 });
  const mats = [bodyMat, bodyMat, bodyMat, bodyMat, face, bodyMat];
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
}

/** Chip scalony z napisem na górze i nóżkami. */
export function chip(w, h, lines, { legs = true } = {}) {
  const g = new THREE.Group();
  const tex = canvasTexture(256, Math.round((256 * h) / w), (ctx, cw, ch) => {
    ctx.fillStyle = '#17141c';
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#d9d2e6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fs = Math.min(40, ch / (lines.length + 1.2));
    lines.forEach((l, i) => {
      ctx.font = `${i === 0 ? 700 : 400} ${fs}px "JetBrains Mono", monospace`;
      ctx.fillText(l, cw / 2, ch / 2 + (i - (lines.length - 1) / 2) * fs * 1.15);
    });
    ctx.beginPath();
    ctx.arc(18, 18, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#2b2733';
    ctx.fill();
  });
  const body = labeledBox(w, h, 0.22, new THREE.MeshStandardMaterial({ color: '#1b1820', roughness: 0.55 }), tex);
  body.position.z = 0.11;
  g.add(body);
  if (legs) {
    const legMat = metal('#c9c3b5', 0.35);
    const n = Math.max(4, Math.round(w / 0.18));
    const legGeo = new THREE.BoxGeometry(0.06, 0.16, 0.06);
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(-w / 2 + (w / n) * (i + 0.5), side * (h / 2 + 0.06), 0.05);
        g.add(leg);
      }
    }
  }
  return g;
}

/** Krzyżak. */
export function dpad(size = 2.0, color = '#2a2830') {
  const g = new THREE.Group();
  const m = rubber(color);
  const arm = size * 0.33;
  const a = new THREE.Mesh(new THREE.BoxGeometry(size, arm, 0.32), m);
  const b = new THREE.Mesh(new THREE.BoxGeometry(arm, size, 0.32), m);
  a.position.z = b.position.z = 0.16;
  g.add(a, b);
  const dot = new THREE.Mesh(new THREE.CylinderGeometry(arm * 0.28, arm * 0.28, 0.02, 20), rubber('#1d1b22'));
  dot.rotation.x = Math.PI / 2;
  dot.position.z = 0.33;
  g.add(dot);
  return g;
}

export function roundButton(r, color, h = 0.3) {
  const geo = new THREE.CylinderGeometry(r, r * 1.02, h, 32);
  const mesh = new THREE.Mesh(geo, plastic(color, { roughness: 0.35, clearcoat: 0.6 }));
  mesh.rotation.x = Math.PI / 2;
  mesh.position.z = h / 2;
  return mesh;
}

export function pillButton(len, r, color) {
  const geo = new THREE.CapsuleGeometry(r, len, 6, 16);
  const mesh = new THREE.Mesh(geo, rubber(color));
  mesh.rotation.z = Math.PI / 2;
  mesh.scale.z = 0.5;
  return mesh;
}

/** Ciemne szczeliny głośnika. */
export function grille(n = 6, len = 1.7, angle = -0.5, color = '#3a3640') {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, len, 4, 8), m);
    s.position.x = (i - (n - 1) / 2) * 0.32;
    s.scale.z = 0.3;
    g.add(s);
  }
  g.rotation.z = angle;
  return g;
}

/** Zbiera części modelu i zapamiętuje ich bazowe pozycje. */
export function registerPart(root, name, obj, explode = [0, 0, 0]) {
  obj.name = name;
  obj.userData.part = name;
  obj.userData.base = obj.position.clone();
  obj.userData.explode = new THREE.Vector3(...explode);
  obj.userData.offset = new THREE.Vector3();
  root.userData.parts = root.userData.parts || {};
  root.userData.parts[name] = obj;
  return obj;
}
