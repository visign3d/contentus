import * as THREE from 'three';

/**
 * Deterministic pseudo-random generator for reproducible architectural textures.
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvasTexture(size, drawFn, { repeat = [1, 1], srgb = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStoneTextures(baseHex, grainAmp, streakAmp, seed) {
  const base = new THREE.Color(baseHex);
  const br = Math.round(base.r * 255);
  const bg = Math.round(base.g * 255);
  const bb = Math.round(base.b * 255);

  const map = makeCanvasTexture(256, (ctx, s) => {
    const rng = mulberry32(seed);
    ctx.fillStyle = `rgb(${br},${bg},${bb})`;
    ctx.fillRect(0, 0, s, s);

    // Subtle horizontal sedimentary strata
    for (let y = 0; y < s; y += 2) {
      const d = Math.round((rng() - 0.5) * streakAmp);
      ctx.fillStyle = `rgba(${d > 0 ? 255 : 40},${d > 0 ? 250 : 35},${d > 0 ? 240 : 30},${Math.abs(d) / 255})`;
      ctx.fillRect(0, y, s, 2);
    }

    // Fine mineral speckle
    for (let i = 0; i < 4200; i++) {
      const x = Math.floor(rng() * s);
      const y = Math.floor(rng() * s);
      const w = 1 + Math.floor(rng() * 3);
      const h = 1 + Math.floor(rng() * 2);
      const v = (rng() - 0.5) * grainAmp;
      const r = Math.min(255, Math.max(0, Math.round(br + v)));
      const g = Math.min(255, Math.max(0, Math.round(bg + v)));
      const b = Math.min(255, Math.max(0, Math.round(bb + v * 0.9)));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, w, h);
    }
  }, { repeat: [1.5, 1.5], srgb: true });

  const roughnessMap = makeCanvasTexture(256, (ctx, s) => {
    const rng = mulberry32(seed + 99);
    ctx.fillStyle = 'rgb(205,205,205)';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 2400; i++) {
      const x = Math.floor(rng() * s);
      const y = Math.floor(rng() * s);
      const c = 175 + Math.floor(rng() * 65);
      ctx.fillStyle = `rgb(${c},${c},${c})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }, { repeat: [1.5, 1.5], srgb: false });

  return { map, roughnessMap };
}

function createWoodTextures(baseHex, darkHex, seed) {
  const base = new THREE.Color(baseHex);
  const dark = new THREE.Color(darkHex);
  const br = Math.round(base.r * 255);
  const bg = Math.round(base.g * 255);
  const bb = Math.round(base.b * 255);
  const dr = Math.round(dark.r * 255);
  const dg = Math.round(dark.g * 255);
  const db = Math.round(dark.b * 255);

  const map = makeCanvasTexture(256, (ctx, s) => {
    const rng = mulberry32(seed);
    ctx.fillStyle = `rgb(${br},${bg},${bb})`;
    ctx.fillRect(0, 0, s, s);

    // Longitudinal timber fibers
    for (let i = 0; i < 160; i++) {
      const y = rng() * s;
      const h = 1 + rng() * 2.5;
      const alpha = 0.08 + rng() * 0.22;
      ctx.fillStyle = `rgba(${dr},${dg},${db},${alpha.toFixed(3)})`;
      ctx.fillRect(0, y, s, h);
    }
    // Fine grain pores
    for (let i = 0; i < 900; i++) {
      const x = rng() * s;
      const y = rng() * s;
      ctx.fillStyle = `rgba(${dr},${dg},${db},0.16)`;
      ctx.fillRect(x, y, 8 + rng() * 20, 1);
    }
  }, { repeat: [2, 1], srgb: true });

  return { map };
}

function createTerracottaTextures(seed) {
  const map = makeCanvasTexture(256, (ctx, s) => {
    const rng = mulberry32(seed);
    ctx.fillStyle = '#a84729';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 3600; i++) {
      const x = Math.floor(rng() * s);
      const y = Math.floor(rng() * s);
      const shade = rng() > 0.5 ? 'rgba(220,120,76,0.18)' : 'rgba(72,26,14,0.18)';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 2 + Math.floor(rng() * 3), 2);
    }
  }, { repeat: [2, 2], srgb: true });
  return { map };
}

export function createArchitecturalMaterials({ textured = true } = {}) {
  const make = (name, opts) => {
    const mat = new THREE.MeshStandardMaterial({
      name,
      color: opts.color,
      roughness: opts.roughness ?? 0.82,
      metalness: opts.metalness ?? 0.0,
      map: textured && opts.textures?.map ? opts.textures.map : null,
      roughnessMap: textured && opts.textures?.roughnessMap ? opts.textures.roughnessMap : null,
    });
    if (textured && opts.textures?.map) {
      // Keep albedo faithful when map is attached
      mat.color.set('#ffffff');
    }
    return mat;
  };

  if (!textured) {
    const clay = (name, hex, roughness = 0.85, metalness = 0.0) =>
      new THREE.MeshStandardMaterial({ name, color: hex, roughness, metalness });
    return {
      limestoneDressed: clay('Limestone_Dressed', '#ded9cf', 0.84),
      limestoneCarved: clay('Limestone_Carved', '#d2ccc0', 0.86),
      limestonePlinth: clay('Limestone_Plinth', '#c4beb2', 0.88),
      pentelicMarble: clay('Pentelic_Marble', '#ebe7df', 0.72),
      stylobate: clay('Stylobate_Stone', '#cdc7bc', 0.84),
      travertine: clay('Roman_Travertine', '#e0d9cc', 0.82),
      ashlarWarm: clay('Ashlar_Warm', '#dbd4c6', 0.84),
      ashlarLight: clay('Ashlar_Light', '#e5dfd3', 0.82),
      limeMortar: clay('Lime_Mortar', '#a8a298', 0.94),
      agedOak: clay('Aged_Oak', '#c7bfb2', 0.84),
      pineSheathing: clay('Pine_Sheathing', '#d8d2c7', 0.86),
      terracotta: clay('Terracotta_Tile', '#cfc6ba', 0.82),
      wroughtIron: clay('Wrought_Iron', '#7e7a74', 0.55, 0.35),
    };
  }

  return {
    limestoneDressed: make('Limestone_Dressed', {
      color: '#c8beaa',
      roughness: 0.82,
      textures: createStoneTextures('#c8beaa', 22, 16, 101),
    }),
    limestoneCarved: make('Limestone_Carved', {
      color: '#b4a790',
      roughness: 0.85,
      textures: createStoneTextures('#b4a790', 26, 20, 202),
    }),
    limestonePlinth: make('Limestone_Plinth', {
      color: '#a39884',
      roughness: 0.88,
      textures: createStoneTextures('#a39884', 24, 18, 303),
    }),
    pentelicMarble: make('Pentelic_Limestone', {
      color: '#dfd8c8',
      roughness: 0.68,
      textures: createStoneTextures('#dfd8c8', 14, 18, 404),
    }),
    stylobate: make('Stylobate_Limestone', {
      color: '#bdb5a4',
      roughness: 0.84,
      textures: createStoneTextures('#bdb5a4', 22, 15, 505),
    }),
    travertine: make('Roman_Travertine', {
      color: '#d2c6b0',
      roughness: 0.78,
      textures: createStoneTextures('#d2c6b0', 24, 26, 606),
    }),
    ashlarWarm: make('Ashlar_Limestone_Warm', {
      color: '#cbbda7',
      roughness: 0.83,
      textures: createStoneTextures('#cbbda7', 22, 16, 707),
    }),
    ashlarLight: make('Ashlar_Limestone_Light', {
      color: '#d8ccb8',
      roughness: 0.80,
      textures: createStoneTextures('#d8ccb8', 20, 14, 808),
    }),
    limeMortar: make('Lime_Mortar_Recess', {
      color: '#888072',
      roughness: 0.95,
      textures: createStoneTextures('#888072', 28, 10, 909),
    }),
    agedOak: make('Aged_Oak_Timber', {
      color: '#6b4423',
      roughness: 0.76,
      textures: createWoodTextures('#6b4423', '#3a220e', 1010),
    }),
    pineSheathing: make('Pine_Sheathing', {
      color: '#9c7849',
      roughness: 0.80,
      textures: createWoodTextures('#9c7849', '#6e502a', 1111),
    }),
    terracotta: make('Terracotta_Clay_Tile', {
      color: '#a84729',
      roughness: 0.72,
      textures: createTerracottaTextures(1212),
    }),
    wroughtIron: new THREE.MeshStandardMaterial({
      name: 'Wrought_Iron_Strap',
      color: '#252629',
      roughness: 0.45,
      metalness: 0.85,
    }),
  };
}
