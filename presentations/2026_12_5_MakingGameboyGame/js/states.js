// Stan sceny 3D dla każdego slajdu (data-scene) i kroku.
// cam/look – kamera, shift – przesunięcie kadru [x, y] jako ułamek szerokości/wysokości
// (dodatnie x → obiekt bardziej w prawo, dodatnie y → wyżej).
// objects – widoczne obiekty: pos, rot (euler XYZ), scale, sway, float, spin,
// explode (0..1), offsets {część: [x,y,z]}, highlight [części].

const PART2_GB = (screen) => ({
  cam: [0, 0, 47], look: [0, 0, 0], shift: [0.31, -0.03],
  objects: { gb: { pos: [0, 0, 0], rot: [-0.08, -0.45, 0.03], sway: 0.18, float: 0.2 } },
  screen: { palette: 'dmg', ...screen }, // zielona paleta DMG (slajd palet podaje własną)
});

const HW_LABELS = {
  1: [{ obj: 'gb', part: 'cpu', at: [0, 1.0, 0.3], text: 'CPU · Sharp SM83 · 4.19 MHz', side: 'top' }],
  2: [
    { obj: 'gb', part: 'wram', at: [0, 0.45, 0.3], text: 'WRAM · 8 KB', side: 'top' },
    { obj: 'gb', part: 'vram', at: [0, -0.45, 0.3], text: 'VRAM · 8 KB', side: 'bottom' },
  ],
  3: [{ obj: 'gb', part: 'lcd', at: [0, 2.15, 0], text: '160 × 144 px · 4 shades', side: 'top' }],
  4: [{ obj: 'gb', part: 'lcd', at: [0, 2.15, 0], text: '8×8 tiles · max 384 in VRAM', side: 'top' }],
  5: [{ obj: 'gb', part: 'lcd', at: [0, 2.15, 0], text: '40 sprites · max 10 per line', side: 'top' }],
  6: [{ obj: 'gb', part: 'speaker', at: [0, -0.9, 0], text: '4 channels: 2× pulse · wave · noise', side: 'bottom' }],
  7: [{ obj: 'gb', part: 'lcd', at: [0, 2.15, 0], text: 'no framebuffer → tiles only', side: 'top' }],
};
// kroki = punkty listy na slajdzie: 1 CPU, 2 RAM/VRAM, 3 ekran, 4 tile, 5 sprite’y, 6 dźwięk, 7 framebuffer
const HW_HIGHLIGHT = { 1: ['cpu'], 2: ['wram', 'vram'], 3: ['lcd'], 4: ['lcd'], 5: ['lcd'], 6: ['speaker'], 7: ['lcd'] };
// slajd 3: zielona paleta DMG (oryginalne kolory gry na Game Boyu)
const HW_SCREEN = {
  4: { mode: 'tiles', src: 'mage_1_1_bg', palette: 'dmg' }, 5: { mode: 'apples', palette: 'dmg' },
  6: { mode: 'walk', palette: 'dmg' }, 7: { mode: 'tiles', src: 'mage_2_2_bg', palette: 'dmg' },
};

// slajd 4: kroki = punkty listy (0 szyna, 1 MBC, 2 bateria, 3 zegar, 4 wibracje, 5 akcelerometr, 6 kamera, 7 sonar)
const CART_MODES = ['bus', 'mbc', 'battery', 'rtc', 'rumble', 'accel', 'camera', 'sonar'];
const CART_VIEW = {
  bus: { cam: [0, 0.5, 27], look: [0, 0, 0] },
  mbc: { cam: [0, 1.5, 30], look: [0, 1, 0] },
  camera: { cam: [0, 1.5, 31], look: [0, 1.2, 0] },
  sonar: { cam: [0, -2.5, 38], look: [0, -3.4, 0] },
};
// współrzędne `at` w układzie płytki (part: 'pcb')
const CL = (at, text, side = 'top', cls = '') => ({ obj: 'cartlab', part: 'pcb', at, text, side, cls });
const CART_LABELS = {
  bus: [CL([0, -2.75, 0.1], '32 pins = CPU bus', 'bottom'), CL([-1.1, 2.15, 0.2], '$0100 · the game starts here', 'top', 'hot')],
  mbc: [CL([1.4, 4.35, 0.2], 'MBC puts a bank into the $4000 window', 'top', 'hot')],
  battery: [CL([-0.85, -1.7, 0.2], 'CR2025 battery keeps the SRAM alive', 'bottom', 'hot')],
  rtc: [CL([0, 0.9, 0.45], 'RTC clock keeps running with the console off', 'top', 'hot')],
  rumble: [CL([0, -2.1, 0.4], 'eccentric-weight motor + its own AAA battery', 'bottom', 'hot')],
  accel: [CL([0, 2.9, 0.1], 'accelerometer: arrows = 2 gravity axes', 'top', 'hot')],
  camera: [CL([0, 3.9 + 0.95, 0.1], 'eye 128×112 · 30 photos', 'top', 'hot')],
  sonar: [CL([0, -6.4, 0.3], 'sonar · fish down to ~20 m', 'left', 'hot')],
};

export const STATES = {
  intro: () => ({
    cam: [0, 1, 47], look: [0, 0, 0], shift: [0.22, 0],
    objects: { gb: { pos: [0, 0, 0], rot: [-0.12, -0.5, 0.04], sway: 0.25, float: 0.25 } },
    screen: { mode: 'title', palette: 'dmg' },
  }),

  history: (step) => {
    if (step < 1) {
      const y = 0;
      return {
        cam: [0, 2, 98], look: [0, 0, 0], shift: [0, 0.075],
        objects: {
          gb: { pos: [-39.15, y + 1.9, 0], rot: [-0.06, 0.12, 0], sway: 0.08 },
          // zdjęcia: bez obrotu, żeby nie było widać, że to płaskie karty
          lynx: { pos: [-17.35, y, 0], rot: [0, 0, 0] },
          gg: { pos: [9.8, y, 0], rot: [0, 0, 0] },
          sv: { pos: [33.8, y, 0], rot: [0, 0, 0] },
        },
        labels: [
          { obj: 'gb', at: [0, -8.6, 0], text: 'Game Boy · 1989', side: 'bottom', cls: 'hot' },
          { obj: 'lynx', at: [0, -6.4, 0], text: 'Atari Lynx · 1989', side: 'bottom' },
          { obj: 'gg', at: [0, -6.4, 0], text: 'Sega Game Gear · 1990', side: 'bottom' },
          { obj: 'sv', at: [0, -6.4, 0], text: 'Watara Supervision · 1992', side: 'bottom' },
        ],
        screen: { mode: 'title', palette: 'dmg' },
      };
    }
    return {
      cam: [0, 2, 101], look: [0, 0, 0], shift: [0, 0.08],
      objects: {
        gb: { pos: [-25, 1.9, 0], rot: [-0.06, 0.15, 0], sway: 0.08 },
        // zdjęcia (Evan-Amos, domena publiczna): bez obrotu
        pocket: { pos: [-8.2, 0, 0], rot: [0, 0, 0] },
        light: { pos: [8.4, 0, 0], rot: [0, 0, 0] },
        gbcPhoto: { pos: [25, 0, 0], rot: [0, 0, 0] },
      },
      labels: [
        { obj: 'gb', at: [0, -8.0, 0], text: '1989 · DMG', side: 'bottom', cls: 'hot' },
        { obj: 'pocket', at: [0, -6.4, 0], text: '1996 · Pocket', side: 'bottom' },
        { obj: 'light', at: [0, -6.4, 0], text: '1998 · Light (Japan)', side: 'bottom' },
        { obj: 'gbcPhoto', at: [0, -6.4, 0], text: '1998 · Color', side: 'bottom' },
      ],
      screen: { mode: 'title', palette: 'dmg' },
    };
  },

  hardware: (step) => ({
    cam: [0, 3, step >= 1 ? 64 : 50], look: [0, 0.5, 0], shift: [0.2, 0.02],
    objects: {
      gb: {
        pos: [0, 0, 0], rot: [0.12, step >= 1 ? 0.95 : -0.4, 0],
        spin: step >= 1 ? 0 : 0.35, explode: step >= 1 ? 1 : 0,
        highlight: HW_HIGHLIGHT[step] || [],
      },
    },
    labels: HW_LABELS[step] || [],
    screen: HW_SCREEN[step] || { mode: 'title', palette: 'dmg' },
  }),

  // slajd 4: kartridż rozłożony na obudowę i płytkę; kroki = moduły w kartridżu
  cartridge: (step) => {
    const mode = CART_MODES[step] || 'bus';
    const view = CART_VIEW[mode] || CART_VIEW.bus;
    return {
      cam: view.cam, look: view.look, shift: [0.25, 0],
      objects: { cartlab: { pos: [-1.4, 0, 0], rot: [0.05, -0.22, 0], explode: 1, sway: mode === 'accel' ? 0 : 0.05 } },
      labels: CART_LABELS[mode] || [],
      cartMode: mode,
    };
  },

  ppu: (step) => (step >= 4 ? {
    // HBlank: Game Boy z falującym ekranem (inny SCX w każdej linii)
    cam: [0, 0, 40], look: [0, 0, 0], shift: [0.27, -0.02],
    objects: { gb: { pos: [0, 0, 0], rot: [-0.06, -0.28, 0.02], sway: 0.12, float: 0.15 } },
    labels: [{ obj: 'gb', part: 'lcd', at: [0, 2.15, 0], text: 'HBlank: new SCX every line', side: 'top', cls: 'hot' }],
    screen: { mode: 'hblank', palette: 'dmg' },
  } : {
    cam: [0, 3, 30], look: [0, 0, 0], shift: [0.25, step >= 1 ? 0.05 : 0],
    objects: { ppu: { pos: [0, 0, 0], rot: [-0.05, step >= 1 ? 0.5 : 0.2, 0], scale: step >= 1 ? 0.98 : 1.6, explode: step >= 1 ? 1 : 0, sway: 0.06 } },
    labels: step >= 1 ? [
      { obj: 'ppu', part: 'bg', at: [-2.4, 2.16, 0], text: '1 · Background 32×32', side: 'top' },
      { obj: 'ppu', part: 'win', at: [-2.4, 2.16, 0], text: '2 · Window', side: 'top' },
      { obj: 'ppu', part: 'spr', at: [-2.4, 2.16, 0], text: step >= 3 ? '3 · OAM: 6 socks = 12 sprites' : '3 · Sprites (OAM)', side: 'top' },
      step >= 3
        ? { obj: 'ppu', part: 'lcd', at: [-2.4, -2.16, 0], text: 'max 10 per line → the 6th disappears', side: 'bottom', cls: 'hot' }
        : { obj: 'ppu', part: 'lcd', at: [0, -2.16, 0], text: 'LCD · line by line', side: 'bottom', cls: 'hot' },
    ] : [],
    ppuSpeed: step >= 2 ? 1 : 0.6,
    ppuVariant: step >= 3 ? 'oam' : 'normal',
  }),

  graphics: () => ({ cam: [0, 0, 40], look: [0, 0, 0], shift: [0.3, 0], objects: {} }),

  sound: () => ({ cam: [0, 0, 40], look: [0, 0, 0], shift: [0.3, 0], objects: {} }),

  tools: (step) => {
    const lift = (i) => (step === i ? { z: 2.6, y: 1.3, s: 1.12 } : { z: 0, y: 0, s: step > 0 ? 0.94 : 1 });
    const carts = ['rgbds', 'gbdk', 'gbstudio'];
    const base = [[-6.4, -0.5, 0, 0.13], [0, 0.4, 0.3, 0], [6.4, -0.5, 0, -0.13]];
    const objects = {};
    carts.forEach((c, i) => {
      const L = lift(i + 1);
      objects[c] = {
        pos: [base[i][0], base[i][1] + L.y, base[i][2] + L.z],
        rot: [-0.1, -0.12 * (i - 1), base[i][3]], scale: L.s, float: 0.15, sway: 0.08,
      };
    });
    return { cam: [0, 0, 40], look: [0, 0, 0], shift: [0.3, 0], objects };
  },

  gbstudio: () => ({
    cam: [0, 0, 34], look: [0, 0, 0], shift: [0.27, 0],
    objects: { gbstudio: { pos: [0, 0, 0], rot: [-0.08, -0.35, 0.05], scale: 1.4, sway: 0.35, float: 0.25 } },
  }),

  scenes: () => ({ cam: [0, 0, 40], look: [0, 0, 0], shift: [0.3, 0], objects: {} }),

  world: () => PART2_GB({ mode: 'title' }),
  sprites: () => PART2_GB({ mode: 'walk' }),
  palettes: (step) => PART2_GB({ mode: 'title', palette: step >= 1 ? 'deamon' : 'dmg' }),
  dialogue: () => PART2_GB({
    mode: 'dialogue', bg: 'mage_2_2_bg',
    pages: [['DESTROY ALL OUR', 'HOMEWORK!'], ['GATHER 5 TASTY', 'APPLES'], ['PAIR UP OUR', 'SOCKS!'], ['FOUL DAEMON AAA', 'I COMMAND THEE!']],
  }),
  scripting: () => PART2_GB({ mode: 'apples' }),
  custom: () => PART2_GB({ mode: 'socks' }),
  debugger: () => PART2_GB({ mode: 'apples' }),

  eject: (step) => {
    if (step < 2) {
      return {
        cam: [0, 6, 60], look: [0, 5, 0], shift: [0.24, 0],
        objects: {
          gb: {
            pos: [0, 0, 0], rot: [0.16, -0.55, 0], sway: 0.1,
            offsets: step >= 1 ? { cart: [0, 7.5, 0.6] } : {},
            partRot: step >= 1 ? { cart: [0.15, Math.PI + 0.5, 0.12] } : {},
            highlight: step >= 1 ? ['cart'] : [],
          },
        },
        fly: step >= 1 ? { pos: [0, 12.8, 0], radius: 10.5 } : null,
        screen: { mode: 'title', palette: 'dmg' },
      };
    }
    return {
      cam: [0, 1, 46], look: [0, 0, 0], shift: [0.24, 0],
      objects: { gb: { pos: [0, 0, 0], rot: [-0.1, -0.4, 0.03], sway: 0.15, float: 0.2 } },
      screen: { mode: 'nameentry', palette: 'dmg' },
    };
  },

  play: () => ({
    cam: [0, 0, 46], look: [0, 0, 0], shift: [0.33, 0],
    objects: { gb: { pos: [0, 0, 0], rot: [-0.1, -0.5, 0.05], sway: 0.3, float: 0.2 } },
    screen: { mode: 'title', palette: 'dmg' },
  }),

  end: () => ({
    cam: [0, 0, 46], look: [0, 0, 0], shift: [0.26, 0],
    objects: { gb: { pos: [0, 0, 0], rot: [-0.08, -0.35, 0], sway: 0.25, float: 0.25 } },
    screen: { mode: 'image', src: 'fin' },
  }),
};
