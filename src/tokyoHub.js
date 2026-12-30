import * as THREE from 'three';
import { DRIVERS, TOKYO_HALF } from './data.js';
import { createChibiRider } from './models.js';
import { placeModel } from './assetLoader.js';

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.65,
    metalness: opts.metalness ?? 0.12,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1
  });
}

// Measured real aspect ratios (W/H and D/H) for all 13 Tokyo buildings so they pack shoulder-to-shoulder with zero gaps!
const BLD_SPEC = {
  '01_Conbini_Whole.glb':   { h: 5.2,  wh: 2.17, dh: 1.32 }, // 11.3 x 6.9
  '02_Ramen_Whole.glb':     { h: 7.4,  wh: 0.87, dh: 0.97 }, // 6.4 x 7.2
  '03_Shophouse_Whole.glb': { h: 9.8,  wh: 0.56, dh: 0.73 }, // 5.5 x 7.2
  '04_Diner_Whole.glb':     { h: 11.0, wh: 0.63, dh: 0.83 }, // 6.9 x 9.1
  '05_Tiled_Whole.glb':     { h: 14.8, wh: 0.42, dh: 0.40 }, // 6.2 x 5.9
  '06_Bookshop_Whole.glb':  { h: 12.6, wh: 0.64, dh: 0.47 }, // 8.1 x 5.9
  '07_Corner_Whole.glb':    { h: 13.4, wh: 0.64, dh: 0.55 }, // 8.6 x 7.4
  '08_Flats_Whole.glb':     { h: 15.2, wh: 0.79, dh: 0.31 }, // 12.0 x 4.7
  '09_Pencil_Whole.glb':    { h: 20.5, wh: 0.34, dh: 0.37 }, // 7.0 x 7.6
  '10_Office_Whole.glb':    { h: 22.5, wh: 0.39, dh: 0.30 }, // 8.8 x 6.8
  '11_Condo_Whole.glb':     { h: 26.5, wh: 0.25, dh: 0.26 }, // 6.6 x 6.9
  '12_Hotel_Whole.glb':     { h: 26.5, wh: 0.43, dh: 0.26 }, // 11.4 x 6.9
  '13_Glass_Whole.glb':     { h: 35.0, wh: 0.24, dh: 0.22 }  // 8.4 x 7.7
};

// ============================================================
// HIGH-DETAIL SLATE STONE FLOOR & ASPHALT TEXTURES
// ============================================================
function makeSlateFlagstoneTexture() {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const c = cv.getContext('2d');

  c.fillStyle = '#242933';
  c.fillRect(0, 0, 512, 512);

  const palette = ['#4b5563', '#525d6d', '#444e5c', '#5b6676', '#485260', '#545f70'];
  const rows = 8;
  const rowH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 64;
    let x = -offset;
    let colIdx = 0;
    while (x < 512) {
      const w = ((r * 7 + colIdx * 3) % 3 === 0) ? 128 : 96;
      const shade = palette[(r * 5 + colIdx * 3) % palette.length];
      c.fillStyle = shade;
      c.fillRect(x + 3, r * rowH + 3, w - 6, rowH - 6);

      c.fillStyle = 'rgba(255,255,255,0.08)';
      c.fillRect(x + 3, r * rowH + 3, w - 6, 4);
      c.fillRect(x + 3, r * rowH + 3, 4, rowH - 6);
      c.fillStyle = 'rgba(0,0,0,0.16)';
      c.fillRect(x + 3, (r + 1) * rowH - 7, w - 6, 4);

      c.fillStyle = 'rgba(255,255,255,0.035)';
      for (let s = 0; s < 8; s++) {
        const sx = x + 8 + ((r * 31 + colIdx * 17 + s * 29) % Math.max(12, w - 16));
        const sy = r * rowH + 8 + ((r * 19 + colIdx * 23 + s * 13) % Math.max(12, rowH - 16));
        c.fillRect(sx, sy, 6, 3);
      }
      x += w;
      colIdx++;
    }
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeAsphaltTexture(rx = 2, ry = 20) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const c = cv.getContext('2d');
  c.fillStyle = '#252b36';
  c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const v = 30 + ((i * 37) % 24);
    c.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    c.fillRect((i * 73) % 256, (i * 131) % 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloatingLabel(text, accentHex, scaleW = 4.2) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 112;
  const c = cv.getContext('2d');
  const accent = `#${accentHex.toString(16).padStart(6, '0')}`;

  c.fillStyle = 'rgba(10, 15, 29, 0.88)';
  c.beginPath();
  c.roundRect(14, 14, cv.width - 28, cv.height - 28, 38);
  c.fill();
  c.lineWidth = 6;
  c.strokeStyle = accent;
  c.stroke();

  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 28px system-ui, -apple-system, "Noto Sans Thai", sans-serif';
  c.fillText(text, cv.width / 2, cv.height / 2 + 2, cv.width - 56);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.scale.set(scaleW, scaleW * 0.22, 1);
  sprite.renderOrder = 10;
  return sprite;
}

function makeChibiNPC({ shirt = 0x0ea5e9, hair = 0x1e293b, skin = 0xfde68a, hat = null }) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.62, 10), mat(shirt, { roughness: 0.65 }));
  body.position.y = 0.45;
  body.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), mat(skin, { roughness: 0.55 }));
  head.position.y = 1.08;
  head.castShadow = true;
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), mat(hair, { roughness: 0.7 }));
  hairCap.position.y = 1.11;
  hairCap.rotation.x = -0.15;
  const eyeGeo = new THREE.SphereGeometry(0.05, 8, 6);
  const eyeMat = mat(0x0f172a);
  const lE = new THREE.Mesh(eyeGeo, eyeMat);
  lE.position.set(-0.13, 1.06, 0.34);
  const rE = lE.clone();
  rE.position.x = 0.13;
  g.add(body, head, hairCap, lE, rE);
  if (hat) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.16, 12), mat(hat, { roughness: 0.4 }));
    cap.position.y = 1.38;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.34), mat(hat));
    brim.position.set(0, 1.32, 0.28);
    g.add(cap, brim);
  }
  return g;
}

function makeRiderMotorcycle() {
  const g = new THREE.Group();
  const red = mat(0xdc2626, { roughness: 0.22, metalness: 0.55 });
  const dark = mat(0x111827, { roughness: 0.5, metalness: 0.35 });
  const chrome = mat(0xe2e8f0, { roughness: 0.18, metalness: 0.85 });
  const glow = mat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.2 });

  const tireGeo = new THREE.TorusGeometry(0.36, 0.14, 10, 18);
  const fWheel = new THREE.Mesh(tireGeo, dark);
  fWheel.rotation.y = Math.PI / 2;
  fWheel.position.set(0, 0.48, 0.82);
  fWheel.castShadow = true;
  const bWheel = fWheel.clone();
  bWheel.position.z = -0.78;
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 1.45), red);
  chassis.position.set(0, 0.72, 0);
  chassis.castShadow = true;
  const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.85, 8), red);
  cowl.rotation.x = Math.PI * 0.38;
  cowl.position.set(0, 0.94, 0.68);
  const hL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), glow);
  hL.position.set(-0.13, 0.9, 1.02);
  const hR = hL.clone();
  hR.position.x = 0.13;
  const ex1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.95, 8), chrome);
  ex1.rotation.x = Math.PI * 0.44;
  ex1.position.set(-0.26, 0.66, -0.68);
  const ex2 = ex1.clone();
  ex2.position.x = 0.26;
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 0.1, 20), mat(0x1e293b, { metalness: 0.4 }));
  plinth.position.y = 0.05;
  g.add(plinth, fWheel, bWheel, chassis, cowl, hL, hR, ex1, ex2);
  return g;
}

function makeZonePedestal(x, z, colorHex, iconText, propType = 'orb') {
  const g = new THREE.Group();
  g.position.set(x, 0.1, z);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.75, 0.16, 8),
    mat(0x1e293b, { roughness: 0.35, metalness: 0.5 })
  );
  base.position.y = 0.08;
  base.receiveShadow = true;

  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.065, 8, 32),
    mat(colorHex, { emissive: colorHex, emissiveIntensity: 1.3 })
  );
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = 0.19;

  let prop;
  if (propType === 'warp') {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.15, 10, 28, Math.PI),
      mat(colorHex, { emissive: colorHex, emissiveIntensity: 1.15, metalness: 0.5 })
    );
    arch.position.y = 1.25;
    const vortex = new THREE.Mesh(
      new THREE.CircleGeometry(1.36, 24),
      mat(0x38bdf8, { emissive: colorHex, emissiveIntensity: 0.85, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
    );
    vortex.position.y = 1.25;
    g.add(arch, vortex);
    prop = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), mat(0x67e8f9, { emissive: 0x38bdf8, emissiveIntensity: 1.4 }));
    prop.position.y = 1.35;
  } else if (propType === 'belt') {
    prop = new THREE.Group();
    prop.position.y = 1.25;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.1, 10, 20), mat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 0.9 }));
    band.rotation.x = Math.PI / 2;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), mat(0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 1.4 }));
    core.position.z = 0.45;
    prop.add(band, core);
  } else {
    prop = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.4, 0),
      mat(colorHex, { emissive: colorHex, emissiveIntensity: 1.35, roughness: 0.15 })
    );
    prop.position.y = 1.3;
  }

  const label = makeFloatingLabel(iconText, colorHex);
  label.position.set(0, 2.85, 0);

  g.add(base, glowRing, prop, label);
  return { group: g, glowRing, prop, label, baseLabelY: 2.85 };
}

function makeMiniBeacon(x, z, colorHex, shortText = null) {
  const g = new THREE.Group();
  g.position.set(x, 0.14, z);
  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.045, 8, 24),
    mat(colorHex, { emissive: colorHex, emissiveIntensity: 1.25 })
  );
  glowRing.rotation.x = Math.PI / 2;
  g.add(glowRing);

  let label = null;
  if (shortText) {
    label = makeFloatingLabel(shortText, colorHex, 3.25);
    label.position.set(0, 2.75, 0);
    g.add(label);
  }
  return { group: g, glowRing, prop: null, label, baseLabelY: 2.75 };
}

// ============================================================
// ULTRA-DENSE REAL TOKYO METROPOLIS (~90+ BUILDINGS & ALL 78 MODELS!)
// ============================================================
export function buildTokyoMetropolis() {
  const group = new THREE.Group();
  const obstacles = [];
  const boxObstacles = [];
  const occluders = [];
  const stations = [];
  const lampLights = [];
  const winMats = [];
  const animCallbacks = [];

  const registerOccluder = ({ anchor, mats, worldBox }) => {
    if (mats && mats.length) {
      occluders.push({ group: anchor, mats, worldBox, fade: 0 });
    }
  };

  // ============================================================
  // 1. VAST SLATE PLAZA, 4 CITY BLOCKS & SHIBUYA 4-WAY CROSSING
  // ============================================================
  const slateTex = makeSlateFlagstoneTexture();
  const slateGround = new THREE.Mesh(
    new THREE.BoxGeometry(148, 0.6, 148),
    new THREE.MeshStandardMaterial({ map: slateTex, roughness: 0.74, metalness: 0.08 })
  );
  slateGround.position.set(0, -0.3, 4);
  slateGround.receiveShadow = true;
  group.add(slateGround);

  const curbMat = mat(0x94a3b8, { roughness: 0.65, metalness: 0.1 });
  const makeBlockSidewalk = (x1, x2, z1, z2) => {
    const w = x2 - x1;
    const d = z2 - z1;
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const tex = slateTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(Math.max(2, Math.round(w / 4)), Math.max(2, Math.round(d / 4)));
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.12, d),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.68, metalness: 0.08 })
    );
    slab.position.set(cx, 0.06, cz);
    slab.receiveShadow = true;
    group.add(slab);

    const nsCurbX = cx < 0 ? x2 - 0.14 : x1 + 0.14;
    const nsCurb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, d), curbMat);
    nsCurb.position.set(nsCurbX, 0.07, cz);
    nsCurb.receiveShadow = true;
    const ewCurbZ = cz < 9 ? z2 - 0.14 : z1 + 0.14;
    const ewCurb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 0.28), curbMat);
    ewCurb.position.set(cx, 0.07, ewCurbZ);
    ewCurb.receiveShadow = true;
    group.add(nsCurb, ewCurb);
  };

  makeBlockSidewalk(-66, -4.5, -56, 5.5);  // NW Quarter
  makeBlockSidewalk(4.5, 66, -56, 5.5);    // NE Quarter
  makeBlockSidewalk(-66, -4.5, 12.5, 66);  // SW Quarter
  makeBlockSidewalk(4.5, 66, 12.5, 66);    // SE Quarter

  // North Forecourt Plaza right in front of 13_Glass Tower HQ
  const northPlaza = new THREE.Mesh(
    new THREE.BoxGeometry(10.6, 0.12, 22),
    new THREE.MeshStandardMaterial({ map: slateTex, roughness: 0.65, metalness: 0.1 })
  );
  northPlaza.position.set(0, 0.06, -29.0);
  northPlaza.receiveShadow = true;
  group.add(northPlaza);

  // Asphalt Grand Boulevard (N-S) + Shibuya Cross Street (E-W)
  const asphaltNS = makeAsphaltTexture(2, 22);
  const roadNS = new THREE.Mesh(
    new THREE.PlaneGeometry(9.0, 82),
    new THREE.MeshStandardMaterial({ map: asphaltNS, roughness: 0.9 })
  );
  roadNS.rotation.x = -Math.PI / 2;
  roadNS.position.set(0, 0.015, 22);
  roadNS.receiveShadow = true;
  group.add(roadNS);

  const asphaltEW = makeAsphaltTexture(28, 2);
  const roadEW = new THREE.Mesh(
    new THREE.PlaneGeometry(132, 7.0),
    new THREE.MeshStandardMaterial({ map: asphaltEW, roughness: 0.9 })
  );
  roadEW.rotation.x = -Math.PI / 2;
  roadEW.position.set(0, 0.017, 9.0);
  roadEW.receiveShadow = true;
  group.add(roadEW);

  // Road Markings, Center Dashes, Zebra Crosswalks & Shibuya Diagonal Scramble!
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const yellowMat = mat(0xfacc15, { roughness: 0.7 });

  for (let z = -14; z <= 42; z += 3.2) {
    if ((z > 2.2 && z < 15.8) || Math.abs(z + 15.5) < 2.2 || Math.abs(z + 4.5) < 2.2 || Math.abs(z - 26.5) < 2.2 || Math.abs(z - 38.5) < 2.2) continue;
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 1.5), whiteMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.025, z);
    group.add(dash);
  }
  for (let x = -54; x <= 54; x += 3.2) {
    if (Math.abs(x) < 7.6 || Math.abs(Math.abs(x) - 24.5) < 2.4) continue;
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.18), whiteMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.025, 9.0);
    group.add(dash);
  }

  const addCrosswalkNS = cz => {
    for (let i = -3; i <= 3; i++) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 2.2), whiteMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(i * 1.12, 0.027, cz);
      group.add(stripe);
    }
    [-4.7, 4.7].forEach(tx => {
      const tact = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.03, 2.6), yellowMat);
      tact.position.set(tx, 0.13, cz);
      group.add(tact);
    });
  };
  const addCrosswalkEW = cx => {
    for (let i = -2; i <= 2; i++) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.56), whiteMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(cx, 0.027, 9.0 + i * 1.12);
      group.add(stripe);
    }
    [5.25, 12.75].forEach(tz => {
      const tact = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.03, 0.35), yellowMat);
      tact.position.set(cx, 0.13, tz);
      group.add(tact);
    });
  };

  addCrosswalkNS(-15.5);
  addCrosswalkNS(-4.5);
  addCrosswalkNS(4.1);
  addCrosswalkNS(13.9);
  addCrosswalkNS(26.5);
  addCrosswalkNS(38.5);
  addCrosswalkEW(-5.8);
  addCrosswalkEW(5.8);
  addCrosswalkEW(-24.5);
  addCrosswalkEW(24.5);

  for (let i = -2; i <= 2; i++) {
    const d1 = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 7.6), whiteMat);
    d1.rotation.x = -Math.PI / 2;
    d1.rotation.z = Math.PI / 4;
    d1.position.set(i * 0.72, 0.026, 9.0 - i * 0.58);
    group.add(d1);
  }

  // ============================================================
  // 2. SHOULDER-TO-SHOULDER TOKYO CITY PACKER (~92 REAL BUILDINGS!)
  // ============================================================
  const addBuilding = (file, { x, z, rotY = 0, hScale = 1, occludable = true, collide = true, castShadow = true }) => {
    const spec = BLD_SPEC[file] || { h: 12, wh: 0.6, dh: 0.6 };
    const targetHeight = spec.h * hScale;
    const rawW = targetHeight * spec.wh;
    const rawD = targetHeight * spec.dh;
    const rotated = Math.abs(Math.sin(rotY)) > 0.7;
    const worldW = rotated ? rawD : rawW;
    const worldD = rotated ? rawW : rawD;

    placeModel(group, file, {
      x,
      y: 0.12,
      z,
      rotY,
      targetHeight,
      occludable,
      castShadow,
      onPlaced: occludable ? registerOccluder : null
    });

    if (collide) {
      const pad = 0.25;
      boxObstacles.push({
        minX: x - Math.max(1.2, worldW / 2 - pad),
        maxX: x + Math.max(1.2, worldW / 2 - pad),
        minZ: z - Math.max(1.2, worldD / 2 - pad),
        maxZ: z + Math.max(1.2, worldD / 2 - pad)
      });
    }
    return { worldW, worldD, targetHeight };
  };

  // Packs a continuous flush row running along Z (facing East or West onto a street!)
  const packRowZ = (files, { frontX, side, startZ, gap = 0.35, hScale = 1, occludable = true, collide = true, castShadow = true }) => {
    const rotY = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    let curZ = startZ;
    for (const item of files) {
      const file = typeof item === 'string' ? item : item.f;
      const hs = (typeof item === 'string' ? 1 : (item.hs ?? 1)) * hScale;
      const spec = BLD_SPEC[file];
      const h = spec.h * hs;
      const spanZ = h * spec.wh;
      const spanX = h * spec.dh;
      const cx = frontX + side * (spanX / 2);
      const cz = curZ + spanZ / 2;
      addBuilding(file, { x: cx, z: cz, rotY, hScale: hs, occludable, collide, castShadow });
      curZ += spanZ + gap;
    }
    return curZ;
  };

  // Packs a continuous flush row running along X (facing North or South onto a street/skyline!)
  const packRowX = (files, { frontZ, side, startX, dir = 1, gap = 0.35, hScale = 1, occludable = true, collide = true, castShadow = true }) => {
    const rotY = side < 0 ? 0 : Math.PI;
    let curX = startX;
    for (const item of files) {
      const file = typeof item === 'string' ? item : item.f;
      const hs = (typeof item === 'string' ? 1 : (item.hs ?? 1)) * hScale;
      const spec = BLD_SPEC[file];
      const h = spec.h * hs;
      const spanX = h * spec.wh;
      const spanZ = h * spec.dh;
      const cx = curX + dir * (spanX / 2);
      const cz = frontZ + side * (spanZ / 2);
      addBuilding(file, { x: cx, z: cz, rotY, hScale: hs, occludable, collide, castShadow });
      curX += dir * (spanX + gap);
    }
    return curX;
  };

  // --- A. INNER AVENUE FRONTAGES (Shoulder-to-shoulder shopping streets, ALL occludable!) ---
  // NE Inner Block (x front = +13.5, z = -20.8 .. +3.2, flush continuous Tokyo block!)
  packRowZ([
    '07_Corner_Whole.glb',
    '05_Tiled_Whole.glb',
    '06_Bookshop_Whole.glb'
  ], { frontX: 13.5, side: 1, startZ: -20.8, gap: 0.4, occludable: true, collide: true });

  // NW Inner Block (x front = -13.5, z = -20.8 .. +2.5, Workshop + Pencil + Diner!)
  packRowZ([
    '03_Shophouse_Whole.glb',
    '09_Pencil_Whole.glb',
    '04_Diner_Whole.glb'
  ], { frontX: -13.5, side: -1, startZ: -19.2, gap: 0.4, occludable: true, collide: true });

  // SE Inner Block (x front = +13.5, z = +15.8 .. +42.8, Conbini + Tiled + Corner!)
  packRowZ([
    '01_Conbini_Whole.glb',
    '05_Tiled_Whole.glb',
    '07_Corner_Whole.glb'
  ], { frontX: 13.5, side: 1, startZ: 15.8, gap: 0.4, occludable: true, collide: true });

  // SW Inner Block (x front = -13.5, z = +15.8 .. +43.8, Ramen + Bookshop + Pencil + Shophouse!)
  packRowZ([
    '02_Ramen_Whole.glb',
    '06_Bookshop_Whole.glb',
    '09_Pencil_Whole.glb',
    '03_Shophouse_Whole.glb'
  ], { frontX: -13.5, side: -1, startZ: 15.8, gap: 0.4, occludable: true, collide: true });

  // --- B. OUTER YOKOCHO ALLEY CANYON WALLS (x = ±27.8, dense high-rises framing the walkable alleys, ALL occludable!) ---
  // NE Alley Wall (z = -22.5 .. +3.8)
  packRowZ([
    '10_Office_Whole.glb',
    '08_Flats_Whole.glb',
    '05_Tiled_Whole.glb'
  ], { frontX: 27.6, side: 1, startZ: -23.0, gap: 0.35, occludable: true, collide: true });

  // NW Alley Wall (z = -23.0 .. +3.8)
  packRowZ([
    '12_Hotel_Whole.glb',
    '09_Pencil_Whole.glb',
    '10_Office_Whole.glb'
  ], { frontX: -27.6, side: -1, startZ: -23.5, gap: 0.35, occludable: true, collide: true });

  // SE Alley Wall (z = +15.8 .. +43.5)
  packRowZ([
    '12_Hotel_Whole.glb',
    '11_Condo_Whole.glb',
    '10_Office_Whole.glb'
  ], { frontX: 27.6, side: 1, startZ: 15.8, gap: 0.35, occludable: true, collide: true });

  // SW Alley Wall (z = +15.8 .. +43.9)
  packRowZ([
    '08_Flats_Whole.glb',
    '11_Condo_Whole.glb',
    '10_Office_Whole.glb'
  ], { frontX: -27.6, side: -1, startZ: 15.8, gap: 0.35, occludable: true, collide: true });

  // --- C. NORTH HERO SKYLINE WALL (Row 1 flush behind North Plaza, occludable!) ---
  addBuilding('13_Glass_Whole.glb', { x: 0, z: -30.5, rotY: 0, hScale: 1.05, occludable: true, collide: true });
  packRowX([
    '12_Hotel_Whole.glb',
    '10_Office_Whole.glb',
    '11_Condo_Whole.glb',
    '09_Pencil_Whole.glb',
    '13_Glass_Whole.glb',
    '08_Flats_Whole.glb'
  ], { frontZ: -26.2, side: -1, startX: -4.8, dir: -1, gap: 0.35, occludable: true, collide: true });
  packRowX([
    '10_Office_Whole.glb',
    '12_Hotel_Whole.glb',
    '09_Pencil_Whole.glb',
    '11_Condo_Whole.glb',
    '13_Glass_Whole.glb',
    '08_Flats_Whole.glb'
  ], { frontZ: -26.2, side: -1, startX: 4.8, dir: 1, gap: 0.35, occludable: true, collide: true });

  // --- D. SOUTH INNER SKYLINE WALL (z = 44.5, occludable so South edge stays crystal-clear!) ---
  packRowX([
    '11_Condo_Whole.glb',
    '12_Hotel_Whole.glb',
    '10_Office_Whole.glb',
    '09_Pencil_Whole.glb',
    '13_Glass_Whole.glb',
    '08_Flats_Whole.glb'
  ], { frontZ: 44.8, side: 1, startX: 0, dir: -1, gap: 0.4, occludable: true, collide: true, castShadow: false });
  packRowX([
    '13_Glass_Whole.glb',
    '10_Office_Whole.glb',
    '12_Hotel_Whole.glb',
    '11_Condo_Whole.glb',
    '09_Pencil_Whole.glb',
    '08_Flats_Whole.glb'
  ], { frontZ: 44.8, side: 1, startX: 0.4, dir: 1, gap: 0.4, occludable: true, collide: true, castShadow: false });

  // --- E. 360° OUTER TOKYO SKYSCRAPER BACKDROP (Peeking high above inner blocks & closing every street vista!) ---
  // North 2nd-Tier Hero Skyscrapers peeking above Row C
  packRowX([
    { f: '13_Glass_Whole.glb', hs: 1.18 },
    { f: '12_Hotel_Whole.glb', hs: 1.14 },
    { f: '13_Glass_Whole.glb', hs: 1.24 },
    { f: '11_Condo_Whole.glb', hs: 1.15 },
    { f: '13_Glass_Whole.glb', hs: 1.18 }
  ], { frontZ: -37.5, side: -1, startX: -24, dir: 1, gap: 2.2, occludable: false, collide: false, castShadow: false });

  // East 2nd-Tier Skyline Canyon (x = +38.2, flanking North & South + closing East Cross Street!)
  packRowZ([
    { f: '13_Glass_Whole.glb', hs: 1.12 },
    { f: '11_Condo_Whole.glb', hs: 1.1 },
    { f: '12_Hotel_Whole.glb', hs: 1.08 },
    { f: '09_Pencil_Whole.glb', hs: 1.1 }
  ], { frontX: 38.2, side: 1, startZ: -31.5, gap: 0.4, occludable: false, collide: false, castShadow: false });
  packRowZ([
    { f: '13_Glass_Whole.glb', hs: 1.12 },
    { f: '10_Office_Whole.glb', hs: 1.1 },
    { f: '12_Hotel_Whole.glb', hs: 1.1 },
    { f: '11_Condo_Whole.glb', hs: 1.08 }
  ], { frontX: 38.2, side: 1, startZ: 15.2, gap: 0.4, occludable: false, collide: false, castShadow: false });
  // Closing East Cross Street Horizon Vista!
  addBuilding('13_Glass_Whole.glb', { x: 46.5, z: 9.0, rotY: -Math.PI / 2, hScale: 1.22, occludable: false, collide: false, castShadow: false });
  addBuilding('12_Hotel_Whole.glb', { x: 46.5, z: 1.2, rotY: -Math.PI / 2, hScale: 1.15, occludable: false, collide: false, castShadow: false });

  // West 2nd-Tier Skyline Canyon (x = -38.2, flanking North & South + closing West Cross Street!)
  packRowZ([
    { f: '11_Condo_Whole.glb', hs: 1.1 },
    { f: '13_Glass_Whole.glb', hs: 1.12 },
    { f: '10_Office_Whole.glb', hs: 1.08 },
    { f: '09_Pencil_Whole.glb', hs: 1.1 }
  ], { frontX: -38.2, side: -1, startZ: -31.5, gap: 0.4, occludable: false, collide: false, castShadow: false });
  packRowZ([
    { f: '12_Hotel_Whole.glb', hs: 1.1 },
    { f: '13_Glass_Whole.glb', hs: 1.14 },
    { f: '11_Condo_Whole.glb', hs: 1.08 },
    { f: '10_Office_Whole.glb', hs: 1.1 }
  ], { frontX: -38.2, side: -1, startZ: 15.2, gap: 0.4, occludable: false, collide: false, castShadow: false });
  // Closing West Cross Street Horizon Vista!
  addBuilding('13_Glass_Whole.glb', { x: -46.5, z: 9.0, rotY: Math.PI / 2, hScale: 1.22, occludable: false, collide: false, castShadow: false });
  addBuilding('12_Hotel_Whole.glb', { x: -46.5, z: 1.2, rotY: Math.PI / 2, hScale: 1.15, occludable: false, collide: false, castShadow: false });

  // ============================================================
  // 3. INTERACTIVE ZONES & ULTRA-DENSE TOKYO DECORATIONS (ALL 19 PROPS!)
  // ============================================================
  const addProp = (file, x, z, rotY, targetHeight, colR = 0, castShadow = true) => {
    placeModel(group, file, { x, y: 0.12, z, rotY, targetHeight, castShadow });
    if (colR > 0) obstacles.push({ x, z, r: colR });
  };

  // --- ZONE A: 🎰 SUMMON GACHA MEGA-ARCADE STREET (NE Promenade) ---
  const summonPad = makeZonePedestal(8.8, -16.5, 0x38bdf8, '🎰 Summon กาชาอีเว้น', 'orb');
  group.add(summonPad.group);
  addProp('Capsule_Machines.glb',          12.3, -19.2, -Math.PI / 2, 2.15, 0.95);
  addProp('Capsule_Machines.glb',          12.3, -16.5, -Math.PI / 2, 2.15, 0.95);
  addProp('Low_Double_Sided_Machines.glb', 12.2, -13.8, -Math.PI / 2, 1.65, 0.9);
  addProp('Capsule_Cart.glb',              7.0,  -12.6, -Math.PI * 0.35, 1.9, 0.85);
  addProp('Capsule_Cart.glb',              11.6, -21.6, -Math.PI * 0.65, 1.9, 0.85);
  // 3 Mini Holographic Limited SSR Rider Pedestals
  ['overlord', 'eclipse', 'cyber'].forEach((id, idx) => {
    const drv = DRIVERS.find(d => d.id === id) || DRIVERS[0];
    const px = 7.2 + idx * 1.65;
    const pz = -20.6;
    const mini = createChibiRider(drv);
    mini.root.scale.setScalar(0.55);
    mini.root.position.set(px, 0.36, pz);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.62, 0.24, 16), mat(0x0f172a, { metalness: 0.6 }));
    disc.position.set(px, 0.24, pz);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.035, 8, 20), mat(drv.c.eye, { emissive: drv.c.eye, emissiveIntensity: 1.1 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(px, 0.37, pz);
    group.add(disc, ring, mini.root);
    animCallbacks.push(t => { mini.root.rotation.y = Math.sin(t * 1.3 + idx) * 0.45; });
  });
  stations.push({ id: 'gacha', label: 'เปิดแท่นอัญเชิญ Summon กาชาอีเว้น!', icon: '🎰', x: 8.8, z: -16.5, r: 2.8, tab: 'gacha', mesh: summonPad });

  // Card Battle Arcade Row (3 cabinets in a glowing arcade row!)
  addProp('Card_Battle_Arcade.glb', 12.4, -9.8, -Math.PI / 2, 2.3, 0.9);
  addProp('Card_Battle_Arcade.glb', 12.4, -7.8, -Math.PI / 2, 2.3, 0.9);
  addProp('Card_Battle_Arcade.glb', 12.4, -5.8, -Math.PI / 2, 2.3, 0.9);
  const arcadeNeBeacon = makeMiniBeacon(10.5, -7.8, 0x38bdf8, '🕹️ เล่นตู้เกมการ์ด');
  group.add(arcadeNeBeacon.group);
  stations.push({ id: 'arcade_ne', label: 'เล่นตู้เกม Card Battle Arcade (ฟรี! รับทอง + SP)', icon: '🕹️', x: 10.5, z: -7.8, r: 2.6, action: 'arcade', mesh: arcadeNeBeacon });

  // Movie Poster Boards at Grand Plaza & Shibuya Corners
  addProp('Movie_Poster_Board.glb', 6.4,  -22.4, Math.PI * 0.14, 2.45, 0.85);
  addProp('Movie_Poster_Board.glb', -6.4, -22.4, -Math.PI * 0.14, 2.45, 0.85);
  addProp('Movie_Poster_Board.glb', 11.4, 3.4,   -Math.PI * 0.25, 2.35, 0.85);
  const posterBeacon = makeMiniBeacon(6.6, -20.8, 0xfbbf24, '🎬 ข่าวอีเว้น');
  group.add(posterBeacon.group);
  stations.push({ id: 'poster_ne', label: 'อ่านบอร์ดข่าวอีเว้นไรเดอร์ (+โบนัสสำรวจ!)', icon: '🎬', x: 6.6, z: -20.8, r: 2.2, action: 'poster', mesh: posterBeacon });

  // Bookshop Outdoor Café + Vending Row (in front of 06_Bookshop!)
  addProp('Rider_Cafe_Set.glb',       11.4, 0.6,  -Math.PI / 2, 1.35, 1.1);
  addProp('Slim_Drink_Machine.glb',   12.6, -3.5, -Math.PI / 2, 2.05, 0.75);
  addProp('Short_Drink_Machine.glb',  12.6, -2.0, -Math.PI / 2, 1.8,  0.75);
  const bookBeacon = makeMiniBeacon(10.5, -1.6, 0xf43f5e, '📚 ร้านหนังสือสเตตัส');
  group.add(bookBeacon.group);
  stations.push({ id: 'bookshop', label: 'เข้าร้านหนังสือไรเดอร์ — อัปสเตตัส & คู่มือ', icon: '📚', x: 10.5, z: -1.6, r: 2.5, tab: 'stats', mesh: bookBeacon });

  // --- ZONE B: 🛠️ RIDER CRAFT WORKSHOP, MOTORCYCLE GARAGE & RETRO DINER (NW Promenade) ---
  const craftPad = makeZonePedestal(-8.8, -16.2, 0xf59e0b, '🛠️ โรงช่างคราฟต์เข็มขัด', 'belt');
  group.add(craftPad.group);
  addProp('Tyre_Stack.glb',      -12.3, -18.8, 0.3, 1.25, 0.8);
  addProp('Tyre_Stack.glb',      -12.3, -13.6, -0.5, 1.15, 0.8);
  addProp('Cardboard_Boxes.glb', -12.2, -17.2, 0.2, 1.2, 0.75);
  const chiefNpc = makeChibiNPC({ shirt: 0xd97706, hair: 0xe2e8f0, hat: 0xf59e0b });
  chiefNpc.position.set(-11.8, 0.12, -16.0);
  chiefNpc.rotation.y = Math.PI / 2;
  group.add(chiefNpc);
  stations.push({ id: 'craft', label: 'เปิดโต๊ะคราฟต์ไอเทม & สร้างเข็มขัด', icon: '🛠️', x: -8.8, z: -16.2, r: 2.8, tab: 'craft', mesh: craftPad });

  // Interactive Rider Motorcycle + NW Vending & Phone Booth
  const bike = makeRiderMotorcycle();
  bike.position.set(-11.4, 0.12, -10.5);
  bike.rotation.y = Math.PI * 0.35;
  group.add(bike);
  obstacles.push({ x: -11.4, z: -10.5, r: 1.2 });
  const bikeBeacon = makeMiniBeacon(-9.6, -10.5, 0xef4444, '🏍️ บูสต์ความเร็ว');
  group.add(bikeBeacon.group);
  stations.push({ id: 'bike', label: 'เบิ้ลเครื่องมอเตอร์ไซค์ไรเดอร์ (บัฟวิ่งเร็ว +30%!)', icon: '🏍️', x: -9.6, z: -10.5, r: 2.3, action: 'bike', mesh: bikeBeacon });

  addProp('Phone_Booth.glb',              -12.4, -7.2, Math.PI / 2, 2.65, 0.85);
  addProp('Street_Drink_Machine.glb',     -12.5, -5.0, Math.PI / 2, 2.25, 0.8);
  addProp('Modern_Black_Machine.glb',     -12.5, -3.5, Math.PI / 2, 2.15, 0.8);

  // Retro Tokyo Diner Patio (04_Diner -> ATK +20% Buff!)
  addProp('Rider_Cafe_Set.glb', -11.4, 1.4, Math.PI / 2, 1.35, 1.1);
  addProp('Rider_Cafe_Set.glb', -11.4, -1.6, Math.PI / 2, 1.35, 1.1);
  const dinerNpc = makeChibiNPC({ shirt: 0xef4444, hair: 0x1e293b, hat: 0xffffff });
  dinerNpc.position.set(-12.2, 0.12, 0.0);
  dinerNpc.rotation.y = Math.PI / 2;
  group.add(dinerNpc);
  const dinerBeacon = makeMiniBeacon(-9.6, -0.2, 0xf97316, '🍔 ไดเนอร์บัฟ ATK');
  group.add(dinerBeacon.group);
  stations.push({ id: 'diner', label: 'กินชุดเบอร์เกอร์ไรเดอร์ (25G → HP/SP เต็ม + ATK +20%!)', icon: '🍔', x: -9.6, z: -0.2, r: 2.5, action: 'ramen_buff', mesh: dinerBeacon });

  // --- ZONE C: 🌀 TOKYO GATE WARP TERMINAL (Grand North Forecourt in front of 13_Glass!) ---
  const warpPad = makeZonePedestal(0, -21.8, 0xa855f7, '🌀 เลือกด่าน & วาร์ปออกรบ', 'warp');
  group.add(warpPad.group);
  addProp('Rider_Cafe_Set.glb', -8.8, -23.6, 0, 1.35, 1.1);
  addProp('Rider_Cafe_Set.glb', 8.8,  -23.6, 0, 1.35, 1.1);
  stations.push({ id: 'warp', label: 'เปิดแผนที่เลือกด่าน & วาร์ปออกรบ!', icon: '🌀', x: 0, z: -21.8, r: 3.1, action: 'stageModal', mesh: warpPad });

  // --- ZONE D: 🍜 RAMEN STREET, CAFÉ, HOT COFFEE ROW & SOUTH ARCADE (SW Promenade) ---
  const healPad = makeZonePedestal(-9.0, 19.2, 0x10b981, '🍜 คาเฟ่ & ราเมน • ฮีลฟรี', 'orb');
  group.add(healPad.group);
  addProp('Rider_Cafe_Set.glb', -11.4, 15.8, Math.PI / 2, 1.35, 1.1);
  addProp('Cardboard_Boxes.glb', -12.4, 21.8, 0.3, 1.15, 0.75);
  const baristaNpc = makeChibiNPC({ shirt: 0x059669, hair: 0x451a03, hat: 0x10b981 });
  baristaNpc.position.set(-12.0, 0.12, 19.2);
  baristaNpc.rotation.y = Math.PI / 2;
  group.add(baristaNpc);
  stations.push({ id: 'heal', label: 'พักฟื้น HP/SP เต็มฟรี & ดูภารกิจสายฟรี', icon: '💚', x: -9.0, z: 19.2, r: 2.8, action: 'heal', tab: 'missions', mesh: healPad });

  // Hot Coffee & Milk Glass-Front Vending Row
  addProp('Coffee_Cup_Machine.glb',      -12.5, 24.0, Math.PI / 2, 2.15, 0.8);
  addProp('Milk_Glass_Front_Machine.glb', -12.5, 25.6, Math.PI / 2, 2.1,  0.8);
  addProp('Retro_Bottle_Machine.glb',    -12.5, 27.2, Math.PI / 2, 2.1,  0.8);
  const coffeeBeacon = makeMiniBeacon(-10.4, 25.6, 0x14b8a6, '☕ ตู้กาแฟ/นม DEF+');
  group.add(coffeeBeacon.group);
  stations.push({ id: 'vending_coffee', label: 'กดกาแฟร้อน/นมไรเดอร์ (15G → +HP/SP & บัฟ DEF +25%!)', icon: '☕', x: -10.4, z: 25.6, r: 2.4, action: 'vending_coffee', mesh: coffeeBeacon });

  // South-West Full Arcade & Gachapon Corner
  addProp('Card_Battle_Arcade.glb',        -12.4, 30.2, Math.PI / 2, 2.3, 0.9);
  addProp('Card_Battle_Arcade.glb',        -12.4, 32.2, Math.PI / 2, 2.3, 0.9);
  addProp('Capsule_Machines.glb',          -12.4, 34.4, Math.PI / 2, 2.1, 0.9);
  addProp('Low_Double_Sided_Machines.glb', -12.4, 36.6, Math.PI / 2, 1.65, 0.85);
  addProp('Capsule_Cart.glb',              -7.4,  34.6, Math.PI * 0.35, 1.9, 0.85);
  addProp('Movie_Poster_Board.glb',        -7.2,  37.6, Math.PI * 0.85, 2.35, 0.85);
  addProp('Phone_Booth.glb',               -12.4, 39.2, Math.PI / 2, 2.65, 0.85);
  const arcadeSwBeacon = makeMiniBeacon(-10.2, 31.4, 0x8b5cf6, '🕹️ อาร์เคดใต้');
  group.add(arcadeSwBeacon.group);
  stations.push({ id: 'arcade_sw', label: 'เล่นตู้อาร์เคดย่านใต้ (ฟรี! รับทอง + SP)', icon: '🕹️', x: -10.2, z: 31.4, r: 2.6, action: 'arcade', mesh: arcadeSwBeacon });

  // --- ZONE E: 🏪 24H CONBINI, DRINK VENDING BANK, PHONE BOOTH & DRIVER HALL (SE Promenade) ---
  const conbiniBeacon = makeZonePedestal(9.4, 21.0, 0x22c55e, '🏪 คอนบินิ • ซื้อยา 20G', 'orb');
  group.add(conbiniBeacon.group);
  const clerkNpc = makeChibiNPC({ shirt: 0x0284c7, hair: 0x0f172a, hat: 0x22c55e });
  clerkNpc.position.set(12.2, 0.12, 21.0);
  clerkNpc.rotation.y = -Math.PI / 2;
  group.add(clerkNpc);
  stations.push({ id: 'conbini', label: 'ซื้อยาฟื้นพลังที่คอนบินิ 24 ชม. (20G → 💊+1)', icon: '🏪', x: 9.4, z: 21.0, r: 2.7, action: 'conbini', mesh: conbiniBeacon });

  // Full 4-Machine Cold Drink Bank right beside Conbini!
  addProp('Slim_Drink_Machine.glb',    12.5, 14.8, -Math.PI / 2, 2.0,  0.75);
  addProp('Street_Drink_Machine.glb',  12.5, 16.2, -Math.PI / 2, 2.25, 0.8);
  addProp('Modern_Black_Machine.glb',  12.5, 17.8, -Math.PI / 2, 2.15, 0.8);
  addProp('Short_Drink_Machine.glb',   12.5, 19.2, -Math.PI / 2, 1.8,  0.75);
  const drinkBeacon = makeMiniBeacon(10.5, 16.8, 0x38bdf8, '🥤 ตู้กดน้ำ SPD+');
  group.add(drinkBeacon.group);
  stations.push({ id: 'vending_drink', label: 'กดเครื่องดื่มชูกำลังไรเดอร์ (15G → +HP/SP & บัฟวิ่งเร็ว +30%!)', icon: '🥤', x: 10.5, z: 16.8, r: 2.4, action: 'vending_speed', mesh: drinkBeacon });

  // Phone Booth + Drink Corner + Poster Board between Conbini & Driver Hall
  addProp('Phone_Booth.glb',           12.4, 25.4, -Math.PI / 2, 2.65, 0.85);
  addProp('Drink_Corner_With_Bins.glb', 12.2, 28.0, -Math.PI / 2, 2.2, 1.0);
  addProp('Movie_Poster_Board.glb',    7.2,  36.8, -Math.PI * 0.82, 2.35, 0.85);
  const phoneBeacon = makeMiniBeacon(10.4, 25.4, 0xec4899, '📞 สายด่วนไรเดอร์');
  group.add(phoneBeacon.group);
  stations.push({ id: 'phone_se', label: 'โทรสายด่วนฐานทัพไรเดอร์ (รับโบนัสรายวัน / วาร์ปด่วน!)', icon: '📞', x: 10.4, z: 25.4, r: 2.3, action: 'phone', mesh: phoneBeacon });

  // Driver Collection & Status Hall (SE South)
  const hallPad = makeZonePedestal(9.4, 32.8, 0xe11d48, '🏆 เข็มขัดแปลงร่าง & สเตตัส', 'belt');
  group.add(hallPad.group);
  addProp('Capsule_Machines.glb',          12.4, 36.2, -Math.PI / 2, 2.1, 0.9);
  addProp('Low_Double_Sided_Machines.glb', 12.4, 38.6, -Math.PI / 2, 1.65, 0.85);
  stations.push({ id: 'drivers', label: 'เปิดคอลเลกชันเข็มขัด & อัปสเตตัส!', icon: '🎛️', x: 9.4, z: 32.8, r: 2.8, tab: 'drivers', mesh: hallPad });

  // --- ZONE F: 📦 AUTHENTIC TOKYO YOKOCHO BACK ALLEYS (ALL Industrial & Urban Props!) ---
  // East Back Alley (x = 22.0..27.4)
  addProp('Drink_Corner_With_Bins.glb', 26.5, -12.0, -Math.PI / 2, 2.2,  0.95);
  addProp('Short_Drink_Machine.glb',    26.6, -15.4, -Math.PI / 2, 1.8,  0.75);
  addProp('Retro_Bottle_Machine.glb',   26.6, -3.5,  -Math.PI / 2, 2.1,  0.8);
  addProp('Cardboard_Boxes.glb',        22.2, -9.5,  0.4, 1.25, 0.8);
  addProp('Cardboard_Boxes.glb',        22.4, -18.5, -0.3, 1.15, 0.75);
  addProp('Cargo_Container.glb',        25.4, 3.0,   0, 2.45, 1.5);
  addProp('Sandbag_Wall.glb',           22.2, 2.8,   Math.PI / 2, 1.2, 0.9);
  addProp('Phone_Booth.glb',            26.6, 17.5,  -Math.PI / 2, 2.6, 0.85);
  addProp('Drink_Corner_With_Bins.glb', 26.5, 24.5,  -Math.PI / 2, 2.2, 0.95);
  addProp('Cardboard_Boxes.glb',        22.4, 22.0,  0.6, 1.2, 0.8);
  addProp('Tyre_Stack.glb',             22.4, 30.5,  0.2, 1.25, 0.8);
  addProp('Sandbag_Wall.glb',           26.2, 34.5,  0, 1.2, 0.9);
  const eastAlleyBeacon = makeMiniBeacon(24.4, -10.5, 0xfacc15, '📦 ค้นของในตรอก');
  group.add(eastAlleyBeacon.group);
  stations.push({ id: 'alley_east', label: 'ค้นลังซัพพลายในตรอกตะวันออก (รับทอง & วัตถุดิบฟรี!)', icon: '📦', x: 24.4, z: -10.5, r: 2.5, action: 'alley_loot', mesh: eastAlleyBeacon });

  // West Back Alley (x = -27.4..-22.0)
  addProp('Drink_Corner_With_Bins.glb', -26.5, 25.0, Math.PI / 2, 2.2,  0.95);
  addProp('Street_Drink_Machine.glb',   -26.6, 20.5, Math.PI / 2, 2.2,  0.8);
  addProp('Coffee_Cup_Machine.glb',     -26.6, -6.0, Math.PI / 2, 2.15, 0.8);
  addProp('Phone_Booth.glb',            -26.6, 16.5, Math.PI / 2, 2.6,  0.85);
  addProp('Cardboard_Boxes.glb',        -22.4, 26.5, -0.3, 1.25, 0.8);
  addProp('Cardboard_Boxes.glb',        -22.4, -12.0, 0.5, 1.2, 0.8);
  addProp('Tyre_Stack.glb',             -22.4, 15.2, 0.5, 1.2, 0.8);
  addProp('Tyre_Stack.glb',             -26.4, -15.5, 0.2, 1.25, 0.8);
  addProp('Cargo_Container.glb',        -25.4, 3.0,  0, 2.45, 1.5);
  addProp('Cargo_Container.glb',        -25.4, 35.0, 0, 2.45, 1.5);
  addProp('Sandbag_Wall.glb',           -22.2, 2.8,  Math.PI / 2, 1.2, 0.9);
  addProp('Sandbag_Wall.glb',           -22.2, 34.5, Math.PI / 2, 1.2, 0.9);
  const westAlleyBeacon = makeMiniBeacon(-24.4, 24.8, 0xfacc15, '📦 ค้นของในตรอก');
  group.add(westAlleyBeacon.group);
  stations.push({ id: 'alley_west', label: 'ค้นลังซัพพลายในตรอกตะวันตก (รับทอง & วัตถุดิบฟรี!)', icon: '📦', x: -24.4, z: 24.8, r: 2.5, action: 'alley_loot', mesh: westAlleyBeacon });

  // ============================================================
  // 4. COMPLETE TOKYO STREET FURNITURE (ALL 8 STREET MODELS!)
  // ============================================================
  const lampSpecs = [
    [-4.9, -20.5, 'Road_Lamp.glb', Math.PI / 2, true],
    [4.9,  -20.5, 'Road_Lamp.glb', -Math.PI / 2, true],
    [-4.9, -11.5, 'Path_Lamp.glb', Math.PI / 2, false],
    [4.9,  -11.5, 'Path_Lamp.glb', -Math.PI / 2, false],
    [-4.9, -1.2,  'Path_Lamp.glb', Math.PI / 2, false],
    [4.9,  -1.2,  'Path_Lamp.glb', -Math.PI / 2, false],
    [-4.9, 2.4,   'Road_Lamp.glb', Math.PI / 2, true],
    [4.9,  2.4,   'Road_Lamp.glb', -Math.PI / 2, true],
    [-4.9, 15.8,  'Road_Lamp.glb', Math.PI / 2, true],
    [4.9,  15.8,  'Road_Lamp.glb', -Math.PI / 2, true],
    [-4.9, 23.0,  'Path_Lamp.glb', Math.PI / 2, false],
    [4.9,  23.0,  'Path_Lamp.glb', -Math.PI / 2, false],
    [-4.9, 31.5,  'Road_Lamp.glb', Math.PI / 2, true],
    [4.9,  31.5,  'Road_Lamp.glb', -Math.PI / 2, true],
    [-4.9, 41.0,  'Path_Lamp.glb', Math.PI / 2, false],
    [4.9,  41.0,  'Path_Lamp.glb', -Math.PI / 2, false],
    [-15.5, 4.9,  'Road_Lamp.glb', 0, false],
    [15.5,  4.9,  'Road_Lamp.glb', 0, false],
    [-15.5, 13.1, 'Road_Lamp.glb', Math.PI, false],
    [15.5,  13.1, 'Road_Lamp.glb', Math.PI, false],
    [-29.5, 4.9,  'Path_Lamp.glb', 0, false],
    [29.5,  4.9,  'Path_Lamp.glb', 0, false],
    [-29.5, 13.1, 'Path_Lamp.glb', Math.PI, false],
    [29.5,  13.1, 'Path_Lamp.glb', Math.PI, false],
    [-24.5, -14.0, 'Path_Lamp.glb', Math.PI / 2, false],
    [24.5,  -14.0, 'Path_Lamp.glb', -Math.PI / 2, false],
    [-24.5, 29.0,  'Path_Lamp.glb', Math.PI / 2, false],
    [24.5,  29.0,  'Path_Lamp.glb', -Math.PI / 2, false]
  ];
  lampSpecs.forEach(([lx, lz, file, rot, hasLight]) => {
    placeModel(group, file, { x: lx, y: 0.12, z: lz, rotY: rot, targetHeight: file === 'Road_Lamp.glb' ? 4.9 : 3.6, castShadow: hasLight });
    if (hasLight) {
      const pl = new THREE.PointLight(0xffdf80, 0, 20, 1.45);
      pl.position.set(lx, 4.5, lz);
      lampLights.push(pl);
      group.add(pl);
    }
  });

  // Dense Guardrail Fences (Straight, Corners, Ends) & Chain Bollards + Chain Sections
  [
    [-4.6, -12.0, Math.PI / 2], [4.6, -12.0, -Math.PI / 2],
    [-4.6, -9.0,  Math.PI / 2], [4.6, -9.0,  -Math.PI / 2],
    [-4.6, -0.5,  Math.PI / 2], [4.6, -0.5,  -Math.PI / 2],
    [-4.6, 18.0,  Math.PI / 2], [4.6, 18.0,  -Math.PI / 2],
    [-4.6, 21.5,  Math.PI / 2], [4.6, 21.5,  -Math.PI / 2],
    [-4.6, 30.8,  Math.PI / 2], [4.6, 30.8,  -Math.PI / 2],
    [-4.6, 34.2,  Math.PI / 2], [4.6, 34.2,  -Math.PI / 2],
    [-11.0, 5.2,  0],           [11.0, 5.2,  0],
    [-15.0, 5.2,  0],           [15.0, 5.2,  0],
    [-11.0, 12.8, Math.PI],     [11.0, 12.8, Math.PI],
    [-15.0, 12.8, Math.PI],     [15.0, 12.8, Math.PI]
  ].forEach(([fx, fz, rot]) => {
    placeModel(group, 'Road_Fence_Straight.glb', { x: fx, y: 0.12, z: fz, rotY: rot, targetHeight: 0.92, castShadow: false });
  });
  [
    [-4.8, 5.0, 0, 'Road_Fence_Corner_Left.glb'],
    [4.8,  5.0, 0, 'Road_Fence_Corner_Right.glb'],
    [-4.8, 13.0, Math.PI, 'Road_Fence_Corner_Right.glb'],
    [4.8,  13.0, Math.PI, 'Road_Fence_Corner_Left.glb'],
    [-21.0, 5.0, 0, 'Road_Fence_Corner_Right.glb'],
    [21.0,  5.0, 0, 'Road_Fence_Corner_Left.glb']
  ].forEach(([x, z, rot, f]) => {
    placeModel(group, f, { x, y: 0.12, z, rotY: rot, targetHeight: 0.92, castShadow: false });
  });
  [
    [-4.6, -13.6, Math.PI / 2], [4.6, -13.6, -Math.PI / 2],
    [-4.6, -7.2,  Math.PI / 2], [4.6, -7.2,  -Math.PI / 2],
    [-4.6, 16.4,  Math.PI / 2], [4.6, 16.4,  -Math.PI / 2],
    [-4.6, 23.4,  Math.PI / 2], [4.6, 23.4,  -Math.PI / 2],
    [-4.6, 29.0,  Math.PI / 2], [4.6, 29.0,  -Math.PI / 2]
  ].forEach(([x, z, rot]) => {
    placeModel(group, 'Road_Fence_End.glb', { x, y: 0.12, z, rotY: rot, targetHeight: 0.92, castShadow: false });
  });

  // Chain Bollards + Chain Sections lining the North Grand Forecourt & Shibuya Plazas
  const chainPairs = [
    [-5.2, -19.5, -5.2, -21.8], [-5.2, -21.8, -5.2, -24.1],
    [5.2,  -19.5, 5.2,  -21.8], [5.2,  -21.8, 5.2,  -24.1],
    [-8.5, 4.9, -6.5, 4.9],     [6.5, 4.9, 8.5, 4.9],
    [-8.5, 13.1, -6.5, 13.1],   [6.5, 13.1, 8.5, 13.1]
  ];
  const bollardSeen = new Set();
  for (const [x1, z1, x2, z2] of chainPairs) {
    for (const [bx, bz] of [[x1, z1], [x2, z2]]) {
      const k = `${bx},${bz}`;
      if (!bollardSeen.has(k)) {
        bollardSeen.add(k);
        placeModel(group, 'Chain_Bollard.glb', { x: bx, y: 0.12, z: bz, targetHeight: 0.92, castShadow: false });
      }
    }
    const rot = Math.abs(x1 - x2) < 0.1 ? Math.PI / 2 : 0;
    placeModel(group, 'Chain_Section.glb', { x: (x1 + x2) / 2, y: 0.12, z: (z1 + z2) / 2, rotY: rot, targetHeight: 0.72, castShadow: false });
  }

  // ============================================================
  // 5. ALL 38 UPGRADED LUSH PLANTS (A + B TREES, BUSHES, HEDGES, POTS, FERNS, VINES!)
  // ============================================================
  // ALL 16 Tree & Bamboo Variants (A + B!) — occludable so Rider stays visible under every canopy!
  const trees = [
    [-6.2, -23.0, 'Tree_Ginkgo_Gold.glb',   5.5],
    [6.2,  -23.0, 'Tree_Maple_Red.glb',     5.2],
    [-6.2, -18.0, 'Tree_Ginkgo_Gold_B.glb', 5.2],
    [6.2,  -18.0, 'Tree_Maple_Red_B.glb',   5.0],
    [-6.4, -10.8, 'Tree_Camphor.glb',       5.4],
    [6.4,  -10.8, 'Tree_Camphor_B.glb',     5.3],
    [-6.4, 2.0,   'Tree_Keyaki.glb',        5.1],
    [6.4,  2.0,   'Tree_Keyaki_B.glb',      5.1],
    [-6.4, 15.8,  'Tree_Ginkgo_Green.glb',  5.0],
    [6.4,  15.8,  'Tree_Ginkgo_Green_B.glb',5.0],
    [-6.2, 23.6,  'Tree_Maple_Green.glb',   5.1],
    [6.2,  23.6,  'Tree_Maple_Green_B.glb', 5.1],
    [-6.2, 31.2,  'Tree_Pine.glb',          5.2],
    [6.2,  31.2,  'Tree_Pine_B.glb',        5.2],
    [-6.2, 41.2,  'Tree_Maple_Red.glb',     5.0],
    [6.2,  41.2,  'Tree_Ginkgo_Gold.glb',   5.2],
    [-19.5, 4.0,  'Tree_Ginkgo_Gold_B.glb', 4.9],
    [19.5,  4.0,  'Tree_Maple_Red_B.glb',   4.9],
    [-19.5, 14.0, 'Tree_Camphor_B.glb',     5.0],
    [19.5,  14.0, 'Tree_Keyaki_B.glb',      4.9],
    [-25.5, -21.0,'Bamboo_Clump.glb',       3.8],
    [25.5,  -21.0,'Bamboo_Clump_B.glb',     3.8],
    [-25.5, 40.5, 'Bamboo_Clump_B.glb',     3.6],
    [25.5,  40.5, 'Bamboo_Clump.glb',       3.6]
  ];
  trees.forEach(([tx, tz, file, th], i) => {
    placeModel(group, file, {
      x: tx, y: 0.12, z: tz, rotY: i * 1.15, targetHeight: th, occludable: true, castShadow: i < 16, onPlaced: registerOccluder
    });
    obstacles.push({ x: tx, z: tz, r: 0.8 });
  });

  // ALL 22 Bushes, Hedges, Flower Pots, Ferns, Tall Grass, Broadleaf & Hanging Vines — PACKED EVERYWHERE!
  const greenery = [
    // North Plaza & Avenue Planter Beds (every bush & flower type!)
    [-6.2, -20.6, 'Bush_Azalea_Pink.glb',      1.05],
    [6.2,  -20.6, 'Bush_Hydrangea_Blue.glb',   1.05],
    [-6.2, -16.6, 'Bush_Azalea_Red.glb',       1.05],
    [6.2,  -16.6, 'Bush_Hydrangea_Purple.glb', 1.05],
    [-6.4, -12.6, 'Bush_Camellia.glb',         1.1],
    [6.4,  -12.6, 'Bush_Clipped.glb',          1.0],
    [-6.4, -8.8,  'Bush_Round.glb',            1.0],
    [6.4,  -8.8,  'Bush_Tall.glb',             1.35],
    [-6.4, -2.5,  'Bush_Low.glb',              0.85],
    [6.4,  -2.5,  'Bush_Corner.glb',           1.05],
    [-6.4, 0.3,   'Hedge_Flower_2.glb',        0.95],
    [6.4,  0.3,   'Hedge_2.glb',               0.95],
    // Shibuya Cross Street Lush Flower Edges
    [-10.5, 4.2,  'Hedge_Flower_2.glb',        0.95],
    [-13.2, 4.2,  'Hedge_2.glb',               0.95],
    [-16.2, 4.2,  'Bush_Azalea_Pink.glb',      1.05],
    [10.5,  4.2,  'Hedge_Flower_2.glb',        0.95],
    [13.2,  4.2,  'Hedge_2.glb',               0.95],
    [16.2,  4.2,  'Bush_Hydrangea_Blue.glb',   1.05],
    [-10.5, 13.8, 'Hedge_Flower_2.glb',        0.95],
    [-13.2, 13.8, 'Bush_Azalea_Red.glb',       1.05],
    [-16.2, 13.8, 'Bush_Camellia.glb',         1.05],
    [10.5,  13.8, 'Hedge_Flower_2.glb',        0.95],
    [13.2,  13.8, 'Bush_Hydrangea_Purple.glb', 1.05],
    [16.2,  13.8, 'Bush_Clipped.glb',          1.0],
    // South Avenue Planter Beds
    [-6.4, 17.6,  'Bush_Azalea_Pink.glb',      1.05],
    [6.4,  17.6,  'Bush_Hydrangea_Blue.glb',   1.05],
    [-6.4, 21.4,  'Bush_Round.glb',            1.0],
    [6.4,  21.4,  'Bush_Low.glb',              0.85],
    [-6.2, 25.4,  'Bush_Tall.glb',             1.3],
    [6.2,  25.4,  'Bush_Corner.glb',           1.05],
    [-6.2, 29.4,  'Hedge_Flower_2.glb',        0.95],
    [6.2,  29.4,  'Hedge_2.glb',               0.95],
    [-6.2, 33.4,  'Bush_Hydrangea_Purple.glb', 1.05],
    [6.2,  33.4,  'Bush_Azalea_Red.glb',       1.05],
    [-6.2, 39.2,  'Bush_Camellia.glb',         1.05],
    [6.2,  39.2,  'Bush_Clipped.glb',          1.0],
    // Storefront Potted Plants flanking EVERY building door & café! (ALL 6 Pot Models!)
    [-12.6, -20.2, 'Pot_Flower.glb',           1.1],
    [-12.6, -15.0, 'Pot_Broadleaf.glb',        1.25],
    [-12.6, -8.5,  'Pot_Bush.glb',             1.1],
    [-12.6, -0.8,  'Pot_Flower_Terra.glb',     1.1],
    [-12.6, 2.8,   'Pot_Broadleaf_Terra.glb',  1.25],
    [12.6,  -20.5, 'Pot_Bush_White.glb',       1.1],
    [12.6,  -12.5, 'Pot_Flower.glb',           1.1],
    [12.6,  -4.6,  'Pot_Broadleaf_Terra.glb',  1.25],
    [12.6,  2.4,   'Pot_Flower_Terra.glb',     1.1],
    [-12.6, 17.5,  'Pot_Flower.glb',           1.1],
    [-12.6, 20.6,  'Pot_Bush_White.glb',       1.1],
    [-12.6, 28.6,  'Pot_Broadleaf.glb',        1.25],
    [12.6,  22.8,  'Pot_Flower_Terra.glb',     1.1],
    [12.6,  29.8,  'Pot_Bush.glb',             1.1],
    [12.6,  34.6,  'Pot_Broadleaf_Terra.glb',  1.25],
    // Ferns, Broadleaf, Tall Grass & Hanging Vines tucking lush life around trees & alleys!
    [-6.6, -19.2, 'Fern.glb',                  0.85],
    [6.6,  -19.2, 'Broadleaf.glb',             0.95],
    [-6.6, 1.2,   'Grass_Tall.glb',            0.9],
    [6.6,  1.2,   'Fern.glb',                  0.85],
    [-6.6, 16.6,  'Broadleaf.glb',             0.95],
    [6.6,  16.6,  'Grass_Tall.glb',            0.9],
    [-23.0, -16.5,'Fern.glb',                  0.95],
    [-23.0, -4.5, 'Grass_Tall.glb',            1.0],
    [23.0,  -16.5,'Broadleaf.glb',             1.05],
    [23.0,  -4.5, 'Fern.glb',                  0.95],
    [23.0,  18.5, 'Grass_Tall.glb',            1.0],
    [-23.0, 20.0, 'Broadleaf.glb',             1.05],
    // Hanging Vines draped high on alley walls & North Plaza edges!
    [-13.2, -13.0,'Vine_Hang.glb',             2.8, 3.6],
    [13.2,  -13.0,'Vine_Hang.glb',             2.8, 3.6],
    [-27.2, 22.0, 'Vine_Hang.glb',             3.0, 4.0],
    [27.2,  -8.0, 'Vine_Hang.glb',             3.0, 4.0]
  ];
  greenery.forEach(([gx, gz, file, gh, gy], idx) => {
    placeModel(group, file, {
      x: gx,
      y: gy ?? 0.12,
      z: gz,
      rotY: (idx * 0.9) % (Math.PI * 2),
      targetHeight: gh,
      castShadow: false
    });
  });

  // ============================================================
  // 6. BUSTLING TOKYO CITIZENS & DRIFTING SAKURA PETALS
  // ============================================================
  const walkers = [
    { x1: -5.4, z1: -18.0, x2: -5.4, z2: 3.5,   speed: 1.4, phase: 0.15, cfg: { shirt: 0x3b82f6, hair: 0x1e293b } },
    { x1: 5.4,  z1: 3.5,   x2: 5.4,  z2: -18.0, speed: 1.3, phase: 0.6,  cfg: { shirt: 0xf43f5e, hair: 0x78350f } },
    { x1: -5.4, z1: 14.5,  x2: -5.4, z2: 38.0,  speed: 1.25, phase: 0.3, cfg: { shirt: 0x10b981, hair: 0x1e293b } },
    { x1: 5.4,  z1: 38.0,  x2: 5.4,  z2: 14.5,  speed: 1.45, phase: 0.8, cfg: { shirt: 0xf59e0b, hair: 0x451a03 } },
    { x1: -28.0, z1: 4.5,  x2: 28.0, z2: 4.5,   speed: 0.95, phase: 0.45, cfg: { shirt: 0xa855f7, hair: 0x0f172a } },
    { x1: 28.0, z1: 13.5,  x2: -28.0, z2: 13.5, speed: 0.9, phase: 0.1,  cfg: { shirt: 0x06b6d4, hair: 0x1e293b } },
    { x1: 24.4, z1: -18.0, x2: 24.4, z2: -2.0,  speed: 1.15, phase: 0.5, cfg: { shirt: 0xec4899, hair: 0x451a03 } },
    { x1: -24.4, z1: 18.0, x2: -24.4, z2: 32.0, speed: 1.1, phase: 0.25, cfg: { shirt: 0xeab308, hair: 0x0f172a } }
  ];
  walkers.forEach(w => {
    const npc = makeChibiNPC(w.cfg);
    group.add(npc);
    animCallbacks.push(t => {
      const u = (Math.sin(t * 0.18 * w.speed + w.phase * 6) + 1) * 0.5;
      const nx = w.x1 + (w.x2 - w.x1) * u;
      const nz = w.z1 + (w.z2 - w.z1) * u;
      const dir = Math.cos(t * 0.18 * w.speed + w.phase * 6) >= 0 ? 0 : Math.PI;
      npc.position.set(nx, 0.12 + Math.abs(Math.sin(t * 7)) * 0.08, nz);
      npc.rotation.y = Math.atan2(w.x2 - w.x1, w.z2 - w.z1) + dir;
    });
  });

  // Drifting Sakura Petals across the city
  const petals = [];
  const petalGeo = new THREE.PlaneGeometry(0.18, 0.12);
  const petalMat = new THREE.MeshBasicMaterial({ color: 0xf9a8d4, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 60; i++) {
    const p = new THREE.Mesh(petalGeo, petalMat);
    p.position.set((Math.random() - 0.5) * 68, 1 + Math.random() * 10, (Math.random() - 0.5) * 72);
    group.add(p);
    petals.push({ mesh: p, spd: 0.65 + Math.random() * 0.55, seed: Math.random() * 10 });
  }
  animCallbacks.push((t, dt) => {
    for (const p of petals) {
      p.mesh.position.y -= p.spd * dt;
      p.mesh.position.x += Math.sin(t * 1.4 + p.seed) * 0.5 * dt;
      p.mesh.rotation.x += dt * 2.1;
      p.mesh.rotation.z += dt * 1.6;
      if (p.mesh.position.y < 0.15) {
        p.mesh.position.y = 10.5;
        p.mesh.position.x = (Math.random() - 0.5) * 68;
      }
    }
  });

  // Named city landmark destinations for Quick-Walk Bar (with clean crosswalk entryZ!)
  const buildings = [
    { id: 'summon_hall',   name: 'โซน Summon กาชาอีเว้น', icon: '🎰', cx: 8.8,  cz: -16.5, entryZ: -15.5, tab: 'gacha' },
    { id: 'rider_lab',     name: 'โรงช่างคราฟต์เข็มขัด',  icon: '🛠️', cx: -8.8, cz: -16.2, entryZ: -15.5, tab: 'craft' },
    { id: 'warp_station',  name: 'ลานวาร์ปโตเกียว',        icon: '🌀', cx: 0,    cz: -21.2, entryZ: -21.2, tab: 'stageModal' },
    { id: 'rider_cafe',    name: 'ร้านราเมน & คาเฟ่ฮีล',   icon: '🍜', cx: -9.0, cz: 19.2,  entryZ: 13.9,  tab: 'missions' },
    { id: 'conbini_shop',  name: 'ร้านคอนบินิ 24 ชม.',     icon: '🏪', cx: 9.4,  cz: 21.0,  entryZ: 13.9,  tab: null },
    { id: 'rider_hall',    name: 'เข็มขัดแปลงร่าง & สเตตัส', icon: '🏆', cx: 9.4, cz: 32.8,  entryZ: 26.5,  tab: 'drivers' },
    { id: 'arcade_corner', name: 'โซนตู้เกม & ตู้กดน้ำ',    icon: '🕹️', cx: 10.2, cz: -7.8,  entryZ: -4.5,  tab: null }
  ];

  function getGroundY(x, z) {
    const onNSRoad = Math.abs(x) < 4.45 && z > -18.0;
    const onEWRoad = z > 5.55 && z < 12.45;
    return (onNSRoad || onEWRoad) ? 0.02 : 0.12;
  }

  return {
    group,
    halfSize: TOKYO_HALF,
    obstacles,
    boxObstacles,
    occluders,
    stations,
    buildings,
    lampLights,
    winMats,
    getGroundY,
    updateWorld(t, dt) {
      for (const cb of animCallbacks) cb(t, dt);
      for (const st of stations) {
        if (st.mesh?.label) {
          const base = st.mesh.baseLabelY ?? 2.85;
          st.mesh.label.position.y = base + Math.sin(t * 2.6 + st.x) * 0.12;
        }
      }
      return null;
    }
  };
}
