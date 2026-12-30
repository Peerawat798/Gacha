import * as THREE from 'three';

const cache = new Map();

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function wrapTex(canvas, rx, ry, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Rich, natural multi-layered meadow grass with soil undertones, 4500+ painted grass blades,
 * moss patches, clover, wildflowers, and a matching bump map so it never looks like flat clay!
 */
export function getLushGrassTextures(repeat = 18) {
  const key = `grass_${repeat}`;
  if (cache.has(key)) return cache.get(key);

  const size = 512;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d');

  const bv = document.createElement('canvas');
  bv.width = size;
  bv.height = size;
  const b = bv.getContext('2d');

  const rand = seededRand(20261230);

  // 1. Earthy mossy base (no flat neon green!)
  c.fillStyle = '#334d25';
  c.fillRect(0, 0, size, size);
  b.fillStyle = '#606060';
  b.fillRect(0, 0, size, size);

  // 2. Soft organic soil & lush moss mottling (seamless tiled across edges!)
  const patchColors = [
    'rgba(74, 112, 46, 0.34)',
    'rgba(58, 92, 37, 0.36)',
    'rgba(96, 134, 54, 0.28)',
    'rgba(62, 74, 42, 0.26)',
    'rgba(40, 68, 28, 0.34)'
  ];
  for (let i = 0; i < 160; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 18 + rand() * 54;
    const col = patchColors[Math.floor(rand() * patchColors.length)];
    const bVal = 90 + Math.floor(rand() * 75);
    for (let ox = -size; ox <= size; ox += size) {
      for (let oy = -size; oy <= size; oy += size) {
        if (px + ox + pr < 0 || px + ox - pr > size || py + oy + pr < 0 || py + oy - pr > size) continue;
        const grad = c.createRadialGradient(px + ox, py + oy, 2, px + ox, py + oy, pr);
        grad.addColorStop(0, col);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = grad;
        c.beginPath();
        c.arc(px + ox, py + oy, pr, 0, Math.PI * 2);
        c.fill();

        b.fillStyle = `rgba(${bVal},${bVal},${bVal},0.16)`;
        b.beginPath();
        b.arc(px + ox, py + oy, pr * 0.75, 0, Math.PI * 2);
        b.fill();
      }
    }
  }

  // 3. 4,800 individual multi-tone grass blades & tufts with crisp directional height in bump map!
  const bladeColors = [
    '#2a451e', '#365925', '#426d2c', '#507f34', '#5f913d',
    '#6ea246', '#7cb14f', '#4a6b31', '#84a94c', '#3d5e29'
  ];
  c.lineCap = 'round';
  b.lineCap = 'round';

  for (let i = 0; i < 4800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 5 + rand() * 11;
    const tilt = (rand() - 0.5) * 8;
    const col = bladeColors[Math.floor(rand() * bladeColors.length)];
    const lw = 0.9 + rand() * 1.4;
    const bShade = 135 + Math.floor(rand() * 115);

    const drawBlade = (ox, oy) => {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.beginPath();
      c.moveTo(x + ox, y + oy);
      c.quadraticCurveTo(x + ox + tilt * 0.5, y + oy - len * 0.55, x + ox + tilt, y + oy - len);
      c.stroke();

      b.strokeStyle = `rgb(${bShade},${bShade},${bShade})`;
      b.lineWidth = lw;
      b.beginPath();
      b.moveTo(x + ox, y + oy);
      b.lineTo(x + ox + tilt, y + oy - len);
      b.stroke();
    };

    drawBlade(0, 0);
    if (x < 16) drawBlade(size, 0);
    if (x > size - 16) drawBlade(-size, 0);
    if (y < 16) drawBlade(0, size);
    if (y > size - 16) drawBlade(0, -size);
  }

  // 4. Tiny clover leaves, pebbles & fallen sakura/wildflower flecks for authentic Japanese park feel!
  const flowers = ['#f9a8d4', '#fbcfe8', '#fef08a', '#f8fafc', '#fde68a'];
  for (let i = 0; i < 95; i++) {
    const fx = rand() * size;
    const fy = rand() * size;
    const r = 1.4 + rand() * 2.2;
    c.fillStyle = flowers[Math.floor(rand() * flowers.length)];
    c.beginPath();
    c.arc(fx, fy, r, 0, Math.PI * 2);
    c.fill();
  }

  const res = {
    map: wrapTex(cv, repeat, repeat, true),
    bumpMap: wrapTex(bv, repeat, repeat, false)
  };
  cache.set(key, res);
  return res;
}

/**
 * Cobblestone / Japanese park stone path texture
 */
export function getParkStoneTextures(rx = 4, ry = 22) {
  const key = `parkstone_${rx}_${ry}`;
  if (cache.has(key)) return cache.get(key);

  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const c = cv.getContext('2d');
  const bv = document.createElement('canvas');
  bv.width = 256;
  bv.height = 256;
  const b = bv.getContext('2d');

  c.fillStyle = '#4a5244';
  c.fillRect(0, 0, 256, 256);
  b.fillStyle = '#303030';
  b.fillRect(0, 0, 256, 256);

  const rand = seededRand(4491);
  const shades = ['#9ca3af', '#a8a29e', '#8e968f', '#b5b0a6', '#949c98'];
  const rows = 8;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    let x = -(r % 2) * 24;
    while (x < 256) {
      const w = 36 + Math.floor(rand() * 24);
      c.fillStyle = shades[Math.floor(rand() * shades.length)];
      c.fillRect(x + 2, r * rh + 2, w - 4, rh - 4);
      c.fillStyle = 'rgba(255,255,255,0.14)';
      c.fillRect(x + 2, r * rh + 2, w - 4, 3);
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.fillRect(x + 2, (r + 1) * rh - 5, w - 4, 3);

      b.fillStyle = '#d8d8d8';
      b.fillRect(x + 2, r * rh + 2, w - 4, rh - 4);
      x += w;
    }
  }
  const res = {
    map: wrapTex(cv, rx, ry, true),
    bumpMap: wrapTex(bv, rx, ry, false)
  };
  cache.set(key, res);
  return res;
}

/**
 * Weathered Tokyo Bay Industrial Concrete slabs with aggregate speckles, oil patches & joint lines
 */
export function getIndustrialConcreteTextures(repeat = 16) {
  const key = `concrete_${repeat}`;
  if (cache.has(key)) return cache.get(key);

  const size = 512;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d');
  const bv = document.createElement('canvas');
  bv.width = size;
  bv.height = size;
  const b = bv.getContext('2d');
  const rand = seededRand(88712);

  c.fillStyle = '#5c6066';
  c.fillRect(0, 0, size, size);
  b.fillStyle = '#909090';
  b.fillRect(0, 0, size, size);

  // Concrete slab seams (2x2 panels per tile)
  const panels = [
    [0, 0, 256, 256, '#62676e'],
    [256, 0, 256, 256, '#595e64'],
    [0, 256, 256, 256, '#5c6168'],
    [256, 256, 256, 256, '#656a72']
  ];
  for (const [px, py, pw, ph, col] of panels) {
    c.fillStyle = col;
    c.fillRect(px + 3, py + 3, pw - 6, ph - 6);
    c.strokeStyle = '#333840';
    c.lineWidth = 5;
    c.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
    b.strokeStyle = '#222222';
    b.lineWidth = 5;
    b.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
  }

  // Weathered water stains & oil grime
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 44;
    const dark = rand() > 0.4;
    const g = c.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, dark ? 'rgba(30,34,40,0.22)' : 'rgba(180,185,190,0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }

  // Fine mineral grain speckles
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 60 + Math.floor(rand() * 85);
    c.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
    c.fillRect(x, y, 2, 2);
    b.fillStyle = `rgb(${v + 40},${v + 40},${v + 40})`;
    b.fillRect(x, y, 2, 2);
  }

  const res = {
    map: wrapTex(cv, repeat, repeat, true),
    bumpMap: wrapTex(bv, repeat, repeat, false)
  };
  cache.set(key, res);
  return res;
}

/**
 * Rain-slicked Storm Bridge Asphalt with grit, tire grooves & wet reflections
 */
export function getStormAsphaltTextures(repeat = 16) {
  const key = `storm_${repeat}`;
  if (cache.has(key)) return cache.get(key);

  const size = 512;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d');
  const bv = document.createElement('canvas');
  bv.width = size;
  bv.height = size;
  const b = bv.getContext('2d');
  const rand = seededRand(55109);

  c.fillStyle = '#242c3b';
  c.fillRect(0, 0, size, size);
  b.fillStyle = '#707070';
  b.fillRect(0, 0, size, size);

  // Steel highway expansion seams
  c.fillStyle = '#18202c';
  c.fillRect(0, 252, size, 8);
  c.fillStyle = '#3b4a62';
  c.fillRect(0, 254, size, 2);
  b.fillStyle = '#202020';
  b.fillRect(0, 252, size, 8);

  // Subtle wet rain-puddle sheen streaks
  for (let i = 0; i < 45; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 20 + rand() * 55;
    const ry = 10 + rand() * 26;
    const g = c.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, 'rgba(56, 189, 248, 0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
  }

  // Asphalt gravel aggregate
  for (let i = 0; i < 5200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 26 + Math.floor(rand() * 48);
    c.fillStyle = `rgb(${v},${v + 5},${v + 14})`;
    c.fillRect(x, y, 2, 2);
    const bvVal = 70 + Math.floor(rand() * 110);
    b.fillStyle = `rgb(${bvVal},${bvVal},${bvVal})`;
    b.fillRect(x, y, 2, 2);
  }

  const res = {
    map: wrapTex(cv, repeat, repeat, true),
    bumpMap: wrapTex(bv, repeat, repeat, false)
  };
  cache.set(key, res);
  return res;
}

/**
 * High-Tech Rider Tower Hex-Armored Metallic Deck with subtle neon circuit grid!
 */
export function getTowerDeckTextures(repeat = 10, accentHex = '#38bdf8') {
  const key = `tower_${repeat}_${accentHex}`;
  if (cache.has(key)) return cache.get(key);

  const size = 512;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d');
  const bv = document.createElement('canvas');
  bv.width = size;
  bv.height = size;
  const b = bv.getContext('2d');

  c.fillStyle = '#141a2e';
  c.fillRect(0, 0, size, size);
  b.fillStyle = '#505050';
  b.fillRect(0, 0, size, size);

  // Armored panel grid (4x4 titanium plates)
  const step = 128;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const px = gx * step;
      const py = gy * step;
      c.fillStyle = (gx + gy) % 2 === 0 ? '#1d2642' : '#182038';
      c.fillRect(px + 4, py + 4, step - 8, step - 8);
      c.strokeStyle = 'rgba(255,255,255,0.09)';
      c.lineWidth = 2;
      c.strokeRect(px + 6, py + 6, step - 12, step - 12);

      // Diagonal tech bevels
      c.strokeStyle = 'rgba(0,0,0,0.35)';
      c.beginPath();
      c.moveTo(px + 14, py + 14);
      c.lineTo(px + step - 14, py + 14);
      c.lineTo(px + step - 14, py + step - 14);
      c.stroke();

      b.fillStyle = '#c0c0c0';
      b.fillRect(px + 5, py + 5, step - 10, step - 10);
      b.fillStyle = '#808080';
      b.fillRect(px + 18, py + 18, step - 36, step - 36);
    }
  }

  // Subtle glowing accent energy seams
  c.strokeStyle = accentHex;
  c.globalAlpha = 0.42;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(0, 256); c.lineTo(512, 256);
  c.moveTo(256, 0); c.lineTo(256, 512);
  c.stroke();
  c.globalAlpha = 1;

  // Center tech node diamond
  c.fillStyle = accentHex;
  c.beginPath();
  c.arc(256, 256, 9, 0, Math.PI * 2);
  c.fill();

  const res = {
    map: wrapTex(cv, repeat, repeat, true),
    bumpMap: wrapTex(bv, repeat, repeat, false)
  };
  cache.set(key, res);
  return res;
}
