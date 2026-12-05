// Konkurencja Game Boya i późniejsze modele GB (Pocket, Light, Color) jako zdjęcia (Evan-Amos, Wikimedia Commons, domena publiczna)
// na płaszczyznach w scenie 3D. Szerokość w cm ≈ realna, dół wyrównany do y = -5.5
// (tak jak dół Game Boya w states.js).
import * as THREE from 'three';

const BOTTOM = -5.5;

function photoCard(src, width, aspect) {
  const g = new THREE.Group();
  const h = width * aspect;
  const mat = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false, opacity: 0 });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, h), mat);
  plane.position.y = BOTTOM + h / 2;
  plane.renderOrder = 2;

  // miękki cień pod spodem (rozmyta, przyciemniona sylwetka)
  const pad = 0.18;
  const shadowMat = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false, opacity: 0 });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width * (1 + pad), h * (1 + pad)), shadowMat);
  shadow.position.set(0.5, BOTTOM + h / 2 - 0.7, -0.3);
  shadow.renderOrder = 1;
  g.add(shadow, plane);

  const img = new Image();
  img.onload = () => {
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    mat.map = tex;
    mat.opacity = 1;
    mat.needsUpdate = true;

    const c = document.createElement('canvas');
    const sw = 512, sh = Math.round(512 * aspect);
    c.width = Math.round(sw * (1 + pad)); c.height = Math.round(sh * (1 + pad));
    const ctx = c.getContext('2d');
    ctx.filter = 'blur(14px) brightness(0)';
    ctx.drawImage(img, (c.width - sw) / 2, (c.height - sh) / 2, sw, sh);
    const st = new THREE.CanvasTexture(c);
    shadowMat.map = st;
    shadowMat.opacity = 0.55;
    shadowMat.needsUpdate = true;
  };
  img.src = src;
  g.userData.size = { w: width, h };
  return g;
}

// proporcje = wysokość / szerokość wyciętych zdjęć (1400 px szerokości)
export const createLynx = () => photoCard('assets/rivals/atari-lynx.webp', 27.3, 806 / 1400);
export const createGameGear = () => photoCard('assets/rivals/sega-game-gear.webp', 21, 847 / 1400);
export const createSupervision = () => photoCard('assets/rivals/watara-supervision.webp', 21, 637 / 1400);

// kolejne Game Boye (zdjęcia pod kątem, więc podajemy wysokość: realna ≈ 12,8 / 13,5 / 13,3 cm)
const byHeight = (src, h, w, hpx) => photoCard(src, (h * w) / hpx, hpx / w);
export const createPocketPhoto = () => byHeight('assets/rivals/gameboy-pocket.webp', 13.2, 900, 1074);
export const createLightPhoto = () => byHeight('assets/rivals/gameboy-light.webp', 13.9, 900, 1087);
export const createColorPhoto = () => byHeight('assets/rivals/gameboy-color.webp', 14.1, 900, 1243);
