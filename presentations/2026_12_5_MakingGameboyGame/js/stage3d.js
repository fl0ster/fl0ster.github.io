// Jedna scena three.js pod wszystkimi slajdami. Każdy slajd ustawia „stan”
// (states.js), a scena płynnie do niego dojeżdża (wygładzanie wykładnicze).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { GBScreen } from './screen.js';
import { loadImage, GAME } from './palette.js';
import { createGameBoy } from './models/gameboy.js';
import { createCartridge, labelRGBDS, labelGBDK, labelGBStudio } from './models/cartridge.js';
import { createLynx, createGameGear, createSupervision, createPocketPhoto, createLightPhoto, createColorPhoto } from './models/rivals.js';
import { createPPU } from './models/ppu.js';
import { createCartLab } from './models/cartlab.js';
import { canvasTexture } from './models/common.js';
import { STATES } from './states.js';

const DECK_W = 1920;
const DECK_H = 1080;
const ACCENT = new THREE.Color('#c77ddf');

async function tryImage(src) {
  try { return await loadImage(src); } catch { return null; }
}

function foulDeamonLabel(logo) {
  return canvasTexture(460, 400, (ctx, w, h) => {
    ctx.fillStyle = '#2a0d2b';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#732973';
    ctx.fillRect(0, 0, w, 10);
    ctx.fillRect(0, h - 10, w, 10);
    if (logo) {
      const s = Math.min((w - 20) / logo.width, (h - 30) / logo.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(logo, (w - logo.width * s) / 2, (h - logo.height * s) / 2, logo.width * s, logo.height * s);
    }
  });
}

function flyLabel(text) {
  const tex = canvasTexture(512, 128, (ctx, w, h) => {
    ctx.font = '700 54px "Silkscreen", monospace';
    const tw = ctx.measureText(text).width + 60;
    const x = (w - tw) / 2;
    ctx.fillStyle = '#311031';
    ctx.fillRect(x, 20, tw, 88);
    ctx.strokeStyle = '#a563bd';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 2, 22, tw - 4, 84);
    ctx.fillStyle = '#f3e6f7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, 66);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  s.scale.set(6, 1.5, 1);
  return s;
}

const damp = (dt, speed = 4.5) => 1 - Math.exp(-dt * speed);

export class Stage {
  constructor({ canvas, labelLayer }) {
    this.canvas = canvas;
    this.labelLayer = labelLayer;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.75;

    const key = new THREE.DirectionalLight('#fff4ec', 1.6);
    key.position.set(-6, 10, 12);
    const rim = new THREE.DirectionalLight('#c46be0', 2.4);
    rim.position.set(8, 4, -10);
    const fill = new THREE.HemisphereLight('#f0dcff', '#2a0d2b', 0.5);
    this.scene.add(key, rim, fill);

    this.camera = new THREE.PerspectiveCamera(30, DECK_W / DECK_H, 2, 400);
    this.cam = { pos: new THREE.Vector3(0, 0, 40), look: new THREE.Vector3(), shift: new THREE.Vector2() };
    this.pointer = new THREE.Vector2();
    this.pointerS = new THREE.Vector2();
    window.addEventListener('pointermove', (e) => {
      this.pointer.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    });

    this.screen = new GBScreen();
    this.objects = {};
    this.cfg = { objects: {} };
    this.labels = [];
    this.ready = this.build();
    this.clock = new THREE.Clock();
    this.time = 0;
    this.renderer.setAnimationLoop(() => this.tick());
  }

  async build() {
    // fonty muszą być gotowe, zanim narysujemy etykiety na canvasach
    await Promise.all([
      document.fonts.load('700 40px "Silkscreen"'),
      document.fonts.load('400 20px "JetBrains Mono"'),
      document.fonts.load('700 20px "JetBrains Mono"'),
      document.fonts.load('italic 30px "Instrument Serif"'),
    ]).catch(() => {});
    const [logo, gbsLogo] = await Promise.all([
      tryImage(GAME('logo.png')),
      tryImage('assets/TODO/gbstudio-logo.png'),
    ]);
    const fdLabel = foulDeamonLabel(logo);
    const T = this.screen.texture;

    const add = (name, obj) => {
      obj.visible = false;
      obj.scale.setScalar(0.0001);
      this.scene.add(obj);
      this.objects[name] = {
        obj,
        pos: new THREE.Vector3(),
        quat: new THREE.Quaternion(),
        scale: 0.0001,
        explode: 0,
        spinAngle: 0,
        placed: false,
      };
    };

    add('gb', createGameBoy({ variant: 'dmg', screen: T, internals: true, cartLabel: fdLabel, cartColor: '#6f6b76' }));
    add('pocket', createPocketPhoto());
    add('light', createLightPhoto());
    add('gbcPhoto', createColorPhoto());
    add('lynx', createLynx());
    add('gg', createGameGear());
    add('sv', createSupervision());
    add('rgbds', createCartridge({ label: labelRGBDS(), color: '#5b5862' }));
    add('gbdk', createCartridge({ label: labelGBDK(), color: '#4a3f5c' }));
    add('gbstudio', createCartridge({ label: labelGBStudio(gbsLogo), color: '#6a3f7a' }));
    add('ppu', createPPU());
    add('cartlab', createCartLab()); // slide 4: cartridge without the game label

    // etykiety wylatujące przy „ejectowaniu”
    const fly = new THREE.Group();
    ['C', 'ASM', 'PLUGINS', 'PHYSICS', 'CAMERA', 'RASTER FX', 'PARALLAX', 'AUDIO', 'SAVES', 'NEW SCENES']
      .forEach((t, i, arr) => {
        const s = flyLabel(t);
        s.userData.a = (i / arr.length) * Math.PI * 2;
        s.userData.y = (i % 3 - 1) * 1.6;
        fly.add(s);
      });
    fly.visible = false;
    this.fly = { obj: fly, k: 0, pos: new THREE.Vector3() };
    this.scene.add(fly);
    if (this.pending) this.setState(...this.pending);
  }

  resize(rect) {
    this.rect = rect;
    this.renderer.setSize(rect.width, rect.height, false);
    Object.assign(this.canvas.style, {
      left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px',
    });
  }

  setState(scene, step) {
    this.pending = [scene, step];
    const fn = STATES[scene] || (() => ({ objects: {} }));
    const cfg = fn(step);
    cfg.objects = cfg.objects || {};
    this.cfg = cfg;
    if (cfg.screen) this.screen.set(cfg.screen, this.time);
    // pierwsze ustawienie: bez animacji pozycji (tylko „wyrośnięcie”)
    for (const [name, o] of Object.entries(this.objects)) {
      const t = cfg.objects[name];
      if (t && !o.placed) {
        o.pos.set(...t.pos);
        o.quat.setFromEuler(new THREE.Euler(...(t.rot || [0, 0, 0])));
        o.placed = true;
      }
    }
    if (!this.camPlaced && cfg.cam) {
      this.cam.pos.set(...cfg.cam);
      this.cam.look.set(...(cfg.look || [0, 0, 0]));
      this.cam.shift.set(...(cfg.shift || [0, 0]));
      this.camPlaced = true;
    }
    this.syncLabels();
  }

  syncLabels() {
    const list = this.cfg.labels || [];
    const layer = this.labelLayer;
    while (this.labels.length < list.length) {
      const el = document.createElement('div');
      el.className = 'anno';
      el.innerHTML = '<i class="anno-dot"></i><span class="anno-line"></span><span class="anno-txt"></span>';
      layer.appendChild(el);
      this.labels.push(el);
    }
    this.labels.forEach((el, i) => {
      const l = list[i];
      if (!l) { el.classList.remove('on'); return; }
      el.querySelector('.anno-txt').textContent = l.text;
      el.className = `anno side-${l.side || 'right'} ${l.cls || ''}`;
      // restart animacji wejścia
      void el.offsetWidth;
      el.classList.add('on');
    });
  }

  tick() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.time += dt;
    const t = this.time;
    const cfg = this.cfg;
    const k = damp(dt, 3.6);

    this.screen.update(t);

    for (const [name, o] of Object.entries(this.objects)) {
      const target = cfg.objects[name];
      const obj = o.obj;
      const tScale = target ? (target.scale ?? 1) : 0;
      o.scale += (tScale - o.scale) * damp(dt, target ? 4 : 6);
      if (o.scale < 0.003 && !target) { obj.visible = false; continue; }
      obj.visible = true;
      if (target) {
        o.pos.lerp(new THREE.Vector3(...target.pos), k);
        o.quat.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(...(target.rot || [0, 0, 0]))), k);
        o.explode += ((target.explode || 0) - o.explode) * damp(dt, 2.6);
      }
      // obrót ciągły; po zatrzymaniu wraca do najbliższego pełnego obrotu
      const spin = target?.spin || 0;
      if (spin) o.spinAngle += spin * dt;
      else {
        const goal = Math.round(o.spinAngle / (Math.PI * 2)) * Math.PI * 2;
        o.spinAngle += (goal - o.spinAngle) * damp(dt, 2.5);
      }
      const sway = (target?.sway || 0) * Math.sin(t * 0.55);
      const extra = new THREE.Quaternion().setFromEuler(new THREE.Euler(sway * 0.25, o.spinAngle + sway, 0));
      obj.quaternion.copy(o.quat).multiply(extra);
      obj.position.copy(o.pos);
      obj.position.y += (target?.float || 0) * Math.sin(t * 1.1 + o.pos.x * 0.3);
      obj.scale.setScalar(Math.max(o.scale, 0.0001));

      // części: rozkładanie + przesunięcia + podświetlenie
      const parts = obj.userData.parts;
      if (parts) {
        const offs = target?.offsets || {};
        const prot = target?.partRot || {};
        const hl = new Set(target?.highlight || []);
        for (const [pn, p] of Object.entries(parts)) {
          const goal = p.userData.explode.clone().multiplyScalar(o.explode);
          if (offs[pn]) goal.add(new THREE.Vector3(...offs[pn]));
          p.userData.offset.lerp(goal, damp(dt, 3));
          p.position.copy(p.userData.base).add(p.userData.offset);
          const qGoal = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(prot[pn] || [0, 0, 0])));
          p.quaternion.slerp(qGoal, damp(dt, 3));
          const ps = hl.has(pn) && o.explode > 0.5 ? (p.userData.hlScale || 1) : 1;
          p.scale.setScalar(p.scale.x + (ps - p.scale.x) * damp(dt, 4));
          this.highlightPart(p, hl.has(pn), t);
        }
      }
    }

    // PPU
    const ppu = this.objects.ppu;
    if (ppu && ppu.obj.visible) {
      ppu.obj.userData.setVariant?.(cfg.ppuVariant);
      ppu.obj.userData.update(t, cfg.ppuSpeed ?? 1);
    }

    // kartridż z modułami (slajd 4)
    const cl = this.objects.cartlab;
    if (cl && cl.obj.visible) cl.obj.userData.update(t, cfg.cartMode);

    // latające etykiety
    if (this.fly) {
      const f = this.fly;
      const on = !!cfg.fly;
      f.k += ((on ? 1 : 0) - f.k) * damp(dt, 3);
      f.obj.visible = f.k > 0.01;
      if (on) f.pos.set(...cfg.fly.pos);
      if (f.obj.visible) {
        const R = (cfg.fly?.radius || 8) * f.k;
        f.obj.position.copy(f.pos);
        f.obj.children.forEach((s) => {
          const a = s.userData.a + t * 0.35;
          s.position.set(Math.cos(a) * R, s.userData.y * f.k + Math.sin(t + s.userData.a) * 0.3, Math.sin(a) * R * 0.6);
          s.material.opacity = f.k;
        });
      }
    }

    // kamera
    if (cfg.cam) {
      this.cam.pos.lerp(new THREE.Vector3(...cfg.cam), k);
      this.cam.look.lerp(new THREE.Vector3(...(cfg.look || [0, 0, 0])), k);
      this.cam.shift.lerp(new THREE.Vector2(...(cfg.shift || [0, 0])), k);
    }
    this.pointerS.lerp(this.pointer, damp(dt, 2));
    const dist = this.cam.pos.distanceTo(this.cam.look);
    const par = dist * 0.018;
    this.camera.position.copy(this.cam.pos).add(new THREE.Vector3(this.pointerS.x * par, -this.pointerS.y * par * 0.6, 0));
    this.camera.lookAt(this.cam.look);
    const w = this.rect?.width || DECK_W;
    const h = this.rect?.height || DECK_H;
    this.camera.setViewOffset(w, h, -this.cam.shift.x * w, this.cam.shift.y * h, w, h);
    this.camera.updateProjectionMatrix();

    this.renderer.render(this.scene, this.camera);
    this.updateLabels();
  }

  highlightPart(p, on, t) {
    p.traverse((m) => {
      if (!m.isMesh) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        if (!mat.emissive) continue;
        if (!mat.userData.orig) mat.userData.orig = { c: mat.emissive.clone(), i: mat.emissiveIntensity };
        if (on) {
          mat.emissive.copy(ACCENT);
          mat.emissiveIntensity = 0.28 + 0.2 * Math.sin(t * 4);
        } else if (mat.userData.hl) {
          mat.emissive.copy(mat.userData.orig.c);
          mat.emissiveIntensity = mat.userData.orig.i;
        }
        mat.userData.hl = on;
      }
    });
  }

  updateLabels() {
    const list = this.cfg.labels || [];
    const v = new THREE.Vector3();
    list.forEach((l, i) => {
      const el = this.labels[i];
      const o = this.objects[l.obj];
      if (!el || !o) return;
      const target = l.part ? o.obj.userData.parts?.[l.part] : o.obj;
      if (!target) return;
      target.updateWorldMatrix(true, false);
      v.set(...(l.at || [0, 0, 0])).applyMatrix4(target.matrixWorld).project(this.camera);
      const x = ((v.x + 1) / 2) * DECK_W;
      const y = ((1 - v.y) / 2) * DECK_H;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    });
  }
}
