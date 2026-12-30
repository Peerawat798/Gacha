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
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeAsphaltTexture(rx = 2, ry = 16) {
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

function makeFloatingLabel(text, accentHex, scaleW = 4.4) {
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
    new THREE.CylinderGeometry(1.65, 1.85, 0.16, 8),
    mat(0x1e293b, { roughness: 0.35, metalness: 0.5 })
  );
  base.position.y = 0.08;
  base.receiveShadow = true;

  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.065, 8, 32),
    mat(colorHex, { emissive: colorHex, emissiveIntensity: 1.3 })
  );
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = 0.19;

  let prop;
  if (propType === 'warp') {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.15, 10, 28, Math.PI),
      mat(colorHex, { emissive: colorHex, emissiveIntensity: 1.15, metalness: 0.5 })
    );
    arch.position.y = 1.25;
    const vortex = new THREE.Mesh(
      new THREE.CircleGeometry(1.4, 24),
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
      new THREE.OctahedronGeometry(0.42, 0),
      mat(colorHex, { emissive: colorHex, emissiveIntensity: 1.35, roughness: 0.15 })
    );
    prop.position.y = 1.3;
  }

  const label = makeFloatingLabel(iconText, colorHex);
  label.position.set(0, 2.85, 0);

  g.add(base, glowRing, prop, label);
  return { group: g, glowRing, prop, label, baseLabelY: 2.85 };
}

// Compact glowing interactive beacon ring for street props (vending machines, arcades, phone booths, ramen, crates!)
function makeMiniBeacon(x, z, colorHex, shortText = null) {
  const g = new THREE.Group();
  g.position.set(x, 0.14, z);
  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.045, 8, 24),
    mat(colorHex, { emissive: colorHex, emissiveIntensity: 1.25 })
  );
  glowRing.rotation.x = Math.PI / 2;
  g.add(glowRing);

  let label = null;
  if (shortText) {
    label = makeFloatingLabel(shortText, colorHex, 3.35);
    label.position.set(0, 2.75, 0);
    g.add(label);
  }
  return { group: g, glowRing, prop: null, label, baseLabelY: 2.75 };
}

// ============================================================
// GRAND MULTI-BLOCK TOKYO METROPOLIS (ALL 13 BUILDINGS + FULL PROPS!)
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
  // 1. SLATE STONE PLAZA, 4 CITY BLOCKS & SHIBUYA SCRAMBLE CROSSING
  // ============================================================
  const slateTex = makeSlateFlagstoneTexture();
  const slateGround = new THREE.Mesh(
    new THREE.BoxGeometry(TOKYO_HALF * 2 + 24, 0.6, TOKYO_HALF * 2 + 28),
    new THREE.MeshStandardMaterial({ map: slateTex, roughness: 0.74, metalness: 0.08 })
  );
  slateGround.position.set(0, -0.3, 2);
  slateGround.receiveShadow = true;
  group.add(slateGround);

  // 4 Raised Slate Flagstone City Block Sidewalks around the Shibuya Intersection!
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

    // Crisp Stone Curbs facing the main N-S and E-W avenues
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

  makeBlockSidewalk(-46, -4.5, -38, 5.5);   // NW District (Workshop, Diner, Condo, Flats)
  makeBlockSidewalk(4.5, 46, -38, 5.5);     // NE District (Summon Plaza, Bookshop, Flats, Tiled)
  makeBlockSidewalk(-46, -4.5, 12.5, 50);   // SW District (Ramen, Café, Arcade, Hotel)
  makeBlockSidewalk(4.5, 46, 12.5, 50);     // SE District (Conbini, Driver Hall, Office, Pencil)

  // North Forecourt Slate Plaza directly in front of 13_Glass Skyscraper HQ
  const northPlaza = new THREE.Mesh(
    new THREE.BoxGeometry(10.4, 0.12, 16.5),
    new THREE.MeshStandardMaterial({ map: slateTex, roughness: 0.65, metalness: 0.1 })
  );
  northPlaza.position.set(0, 0.06, -26.2);
  northPlaza.receiveShadow = true;
  group.add(northPlaza);

  // Asphalt Avenue: North-South Grand Boulevard + East-West Shibuya Cross Street
  const asphaltNS = makeAsphaltTexture(2, 16);
  const roadNS = new THREE.Mesh(
    new THREE.PlaneGeometry(9.0, 68),
    new THREE.MeshStandardMaterial({ map: asphaltNS, roughness: 0.9 })
  );
  roadNS.rotation.x = -Math.PI / 2;
  roadNS.position.set(0, 0.015, 16);
  roadNS.receiveShadow = true;
  group.add(roadNS);

  const asphaltEW = makeAsphaltTexture(18, 2);
  const roadEW = new THREE.Mesh(
    new THREE.PlaneGeometry(92, 7.0),
    new THREE.MeshStandardMaterial({ map: asphaltEW, roughness: 0.9 })
  );
  roadEW.rotation.x = -Math.PI / 2;
  roadEW.position.set(0, 0.017, 9.0);
  roadEW.receiveShadow = true;
  group.add(roadEW);

  // Crisp White Road Markings, Lane Dashes & Shibuya 4-Way Scramble Crosswalk!
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const yellowMat = mat(0xfacc15, { roughness: 0.7 });

  // N-S center dashes (skip intersection & crosswalks)
  for (let z = -14; z <= 38; z += 3.2) {
    if ((z > 2.2 && z < 15.8) || Math.abs(z + 15.5) < 2.2 || Math.abs(z + 4.5) < 2.2 || Math.abs(z - 26.5) < 2.2) continue;
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 1.5), whiteMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.025, z);
    group.add(dash);
  }
  // E-W center dashes
  for (let x = -38; x <= 38; x += 3.2) {
    if (Math.abs(x) < 7.6) continue;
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

  // Shibuya 4-Way Scramble Crossing + Avenue Crosswalks!
  addCrosswalkNS(-15.5);
  addCrosswalkNS(-4.5);
  addCrosswalkNS(4.1);
  addCrosswalkNS(13.9);
  addCrosswalkNS(26.5);
  addCrosswalkEW(-5.8);
  addCrosswalkEW(5.8);

  // Iconic Diagonal Shibuya Scramble Stripes inside the central crossing!
  for (let i = -2; i <= 2; i++) {
    const d1 = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 7.6), whiteMat);
    d1.rotation.x = -Math.PI / 2;
    d1.rotation.z = Math.PI / 4;
    d1.position.set(i * 0.72, 0.026, 9.0 - i * 0.58);
    group.add(d1);
  }

  // ============================================================
  // 2. ALL 13 REAL TOKYO BUILDINGS IN MULTI-BLOCK METROPOLIS (24 TOTAL!)
  //    Every building registers as `occludable: true` so walking behind
  //    or right next to ANY building turns it smoothly translucent!
  // ============================================================
  const addRealBuilding = (file, { x, z, rotY = 0, targetHeight, colW, colD }) => {
    placeModel(group, file, {
      x,
      y: 0.12,
      z,
      rotY,
      targetHeight,
      occludable: true,
      onPlaced: registerOccluder
    });
    if (colW && colD) {
      boxObstacles.push({
        minX: x - colW / 2,
        maxX: x + colW / 2,
        minZ: z - colD / 2,
        maxZ: z + colD / 2
      });
    }
  };

  // --- NORTH GRAND SKYLINE (facing South, flanking 13_Glass Tower HQ!) ---
  addRealBuilding('13_Glass_Whole.glb',  { x: 0,     z: -29.8, rotY: 0, targetHeight: 25.0, colW: 9.2, colD: 7.4 });
  addRealBuilding('12_Hotel_Whole.glb',  { x: -14.8, z: -28.6, rotY: 0, targetHeight: 19.2, colW: 10.0, colD: 7.5 });
  addRealBuilding('10_Office_Whole.glb', { x: 14.8,  z: -28.6, rotY: 0, targetHeight: 17.8, colW: 9.0, colD: 7.4 });
  addRealBuilding('11_Condo_Whole.glb',  { x: -29.2, z: -28.0, rotY: 0, targetHeight: 16.8, colW: 8.8, colD: 7.4 });
  addRealBuilding('09_Pencil_Whole.glb', { x: 29.2,  z: -28.0, rotY: 0, targetHeight: 16.2, colW: 8.2, colD: 7.2 });

  // --- NORTH-EAST BLOCK (Summon Plaza, Bookshop + Back Alley Skyline) ---
  addRealBuilding('07_Corner_Whole.glb',   { x: 17.4, z: -14.0, rotY: -Math.PI / 2, targetHeight: 11.2, colW: 8.0, colD: 8.0 });
  addRealBuilding('06_Bookshop_Whole.glb', { x: 17.6, z: -1.8,  rotY: -Math.PI / 2, targetHeight: 10.6, colW: 8.2, colD: 8.0 });
  addRealBuilding('08_Flats_Whole.glb',    { x: 34.0, z: -14.0, rotY: -Math.PI / 2, targetHeight: 13.8, colW: 8.6, colD: 8.2 });
  addRealBuilding('05_Tiled_Whole.glb',    { x: 34.0, z: -1.8,  rotY: -Math.PI / 2, targetHeight: 11.8, colW: 8.2, colD: 8.2 });

  // --- NORTH-WEST BLOCK (Rider Workshop, Retro Diner + Back Alley Skyline) ---
  addRealBuilding('03_Shophouse_Whole.glb', { x: -17.2, z: -14.0, rotY: Math.PI / 2, targetHeight: 7.8,  colW: 7.8, colD: 7.8 });
  addRealBuilding('04_Diner_Whole.glb',     { x: -17.6, z: -1.8,  rotY: Math.PI / 2, targetHeight: 9.2,  colW: 8.2, colD: 8.2 });
  addRealBuilding('11_Condo_Whole.glb',     { x: -34.0, z: -14.0, rotY: Math.PI / 2, targetHeight: 15.5, colW: 8.8, colD: 8.0 });
  addRealBuilding('08_Flats_Whole.glb',     { x: -34.0, z: -1.8,  rotY: Math.PI / 2, targetHeight: 13.2, colW: 8.6, colD: 8.0 });

  // --- SOUTH-EAST BLOCK (24h Conbini, Driver Hall + Outer Towers) ---
  addRealBuilding('01_Conbini_Whole.glb', { x: 17.2, z: 20.0, rotY: -Math.PI / 2, targetHeight: 5.6,  colW: 8.0, colD: 8.0 });
  addRealBuilding('05_Tiled_Whole.glb',   { x: 17.5, z: 31.4, rotY: -Math.PI / 2, targetHeight: 11.8, colW: 8.2, colD: 8.2 });
  addRealBuilding('10_Office_Whole.glb',  { x: 34.0, z: 20.0, rotY: -Math.PI / 2, targetHeight: 16.5, colW: 9.0, colD: 8.0 });
  addRealBuilding('09_Pencil_Whole.glb',  { x: 34.0, z: 31.6, rotY: -Math.PI / 2, targetHeight: 15.0, colW: 8.2, colD: 7.4 });

  // --- SOUTH-WEST BLOCK (Ramen Shop, South Arcade Corner + Outer Skyline) ---
  addRealBuilding('02_Ramen_Whole.glb',    { x: -17.0, z: 20.0, rotY: Math.PI / 2, targetHeight: 6.6,  colW: 7.8, colD: 7.8 });
  addRealBuilding('07_Corner_Whole.glb',   { x: -17.5, z: 31.4, rotY: Math.PI / 2, targetHeight: 11.0, colW: 8.2, colD: 8.2 });
  addRealBuilding('12_Hotel_Whole.glb',    { x: -34.0, z: 20.2, rotY: Math.PI / 2, targetHeight: 18.0, colW: 9.6, colD: 8.0 });
  addRealBuilding('06_Bookshop_Whole.glb', { x: -34.0, z: 31.8, rotY: Math.PI / 2, targetHeight: 10.6, colW: 8.2, colD: 8.0 });

  // --- SOUTH HORIZON BACKDROP (completing the 360° Tokyo cityscape!) ---
  addRealBuilding('10_Office_Whole.glb', { x: -15.5, z: 44.0, rotY: Math.PI, targetHeight: 16.5 });
  addRealBuilding('11_Condo_Whole.glb',  { x: 0,     z: 44.5, rotY: Math.PI, targetHeight: 15.8 });
  addRealBuilding('12_Hotel_Whole.glb',  { x: 15.5,  z: 44.0, rotY: Math.PI, targetHeight: 18.0 });

  // ============================================================
  // 3. INTERACTIVE ZONES & USABLE PROPS ACROSS THE ENTIRE CITY!
  // ============================================================

  // --- ZONE A: 🎰 SUMMON GACHA ARCADE PLAZA (NE in front of 07_Corner) ---
  const summonPad = makeZonePedestal(9.2, -14.0, 0x38bdf8, '🎰 Summon กาชาอีเว้น', 'orb');
  group.add(summonPad.group);
  placeModel(group, 'Capsule_Machines.glb',          { x: 12.2, y: 0.12, z: -16.8, rotY: 0, targetHeight: 2.15 });
  placeModel(group, 'Low_Double_Sided_Machines.glb', { x: 12.2, y: 0.12, z: -11.2, rotY: -Math.PI / 2, targetHeight: 1.65 });
  placeModel(group, 'Capsule_Cart.glb',              { x: 7.0,  y: 0.12, z: -10.0, rotY: -Math.PI * 0.35, targetHeight: 1.9 });
  obstacles.push(
    { x: 12.2, z: -16.8, r: 1.05 },
    { x: 12.2, z: -11.2, r: 0.95 },
    { x: 7.0,  z: -10.0, r: 0.9 }
  );

  // 3 Mini Holographic Limited SSR Rider Display Pedestals!
  ['overlord', 'eclipse', 'cyber'].forEach((id, idx) => {
    const drv = DRIVERS.find(d => d.id === id) || DRIVERS[0];
    const px = 7.4 + idx * 1.8;
    const pz = -17.8;
    const mini = createChibiRider(drv);
    mini.root.scale.setScalar(0.55);
    mini.root.position.set(px, 0.36, pz);
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.64, 0.24, 16),
      mat(0x0f172a, { metalness: 0.6 })
    );
    disc.position.set(px, 0.24, pz);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.035, 8, 20),
      mat(drv.c.eye, { emissive: drv.c.eye, emissiveIntensity: 1.1 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(px, 0.37, pz);
    group.add(disc, ring, mini.root);
    animCallbacks.push(t => { mini.root.rotation.y = Math.sin(t * 1.3 + idx) * 0.45; });
  });
  stations.push({
    id: 'gacha',
    label: 'เปิดแท่นอัญเชิญ Summon กาชาอีเว้น!',
    icon: '🎰',
    x: 9.2,
    z: -14.0,
    r: 2.8,
    tab: 'gacha',
    mesh: summonPad
  });

  // Interactive Card Battle Arcade right beside Summon Plaza!
  placeModel(group, 'Card_Battle_Arcade.glb', { x: 12.6, y: 0.12, z: -7.5, rotY: -Math.PI / 2, targetHeight: 2.3 });
  obstacles.push({ x: 12.6, z: -7.5, r: 0.95 });
  const arcadeNeBeacon = makeMiniBeacon(11.1, -7.5, 0x38bdf8, '🕹️ เล่นตู้เกมการ์ด');
  group.add(arcadeNeBeacon.group);
  stations.push({
    id: 'arcade_ne',
    label: 'เล่นตู้เกม Card Battle Arcade (ฟรี! รับทอง + SP)',
    icon: '🕹️',
    x: 11.1,
    z: -7.5,
    r: 2.5,
    action: 'arcade',
    mesh: arcadeNeBeacon
  });

  // Interactive Movie Poster Board (Event Info + Scout Bonus!)
  placeModel(group, 'Movie_Poster_Board.glb', { x: 6.8, y: 0.12, z: -20.6, rotY: Math.PI * 0.14, targetHeight: 2.4 });
  obstacles.push({ x: 6.8, z: -20.6, r: 0.85 });
  const posterBeacon = makeMiniBeacon(6.8, -19.2, 0xfbbf24, '🎬 ข่าวอีเว้น');
  group.add(posterBeacon.group);
  stations.push({
    id: 'poster_ne',
    label: 'อ่านบอร์ดข่าวอีเว้นไรเดอร์ (+โบนัสสำรวจ!)',
    icon: '🎬',
    x: 6.8,
    z: -19.2,
    r: 2.0,
    action: 'poster',
    mesh: posterBeacon
  });

  // Interactive Bookshop Counter (06_Bookshop -> Stats & Drivers!)
  const bookBeacon = makeMiniBeacon(11.4, -1.8, 0xf43f5e, '📚 ร้านหนังสือสเตตัส');
  group.add(bookBeacon.group);
  stations.push({
    id: 'bookshop',
    label: 'เข้าร้านหนังสือไรเดอร์ — อัปสเตตัส & คู่มือ',
    icon: '📚',
    x: 11.4,
    z: -1.8,
    r: 2.4,
    tab: 'stats',
    mesh: bookBeacon
  });

  // --- ZONE B: 🛠️ RIDER CRAFT WORKSHOP + MOTORCYCLE (NW in front of 03_Shophouse) ---
  const craftPad = makeZonePedestal(-9.2, -14.0, 0xf59e0b, '🛠️ โรงช่างคราฟต์เข็มขัด', 'belt');
  group.add(craftPad.group);
  const chiefNpc = makeChibiNPC({ shirt: 0xd97706, hair: 0xe2e8f0, hat: 0xf59e0b });
  chiefNpc.position.set(-12.2, 0.12, -14.0);
  chiefNpc.rotation.y = Math.PI / 2;
  group.add(chiefNpc);
  stations.push({
    id: 'craft',
    label: 'เปิดโต๊ะคราฟต์ไอเทม & สร้างเข็มขัด',
    icon: '🛠️',
    x: -9.2,
    z: -14.0,
    r: 2.8,
    tab: 'craft',
    mesh: craftPad
  });

  // Interactive Rider Motorcycle (Turbo Speed Boost!)
  const bike = makeRiderMotorcycle();
  bike.position.set(-11.4, 0.12, -8.8);
  bike.rotation.y = Math.PI * 0.35;
  group.add(bike);
  obstacles.push({ x: -11.4, z: -8.8, r: 1.25 });
  const bikeBeacon = makeMiniBeacon(-9.8, -8.8, 0xef4444, '🏍️ บูสต์ความเร็ว');
  group.add(bikeBeacon.group);
  stations.push({
    id: 'bike',
    label: 'เบิ้ลเครื่องมอเตอร์ไซค์ไรเดอร์ (บัฟวิ่งเร็ว +35%!)',
    icon: '🏍️',
    x: -9.8,
    z: -8.8,
    r: 2.2,
    action: 'bike',
    mesh: bikeBeacon
  });

  // Interactive Retro Diner (04_Diner -> Eat Rider Meal for +20% ATK Buff!)
  const dinerNpc = makeChibiNPC({ shirt: 0xef4444, hair: 0x1e293b, hat: 0xffffff });
  dinerNpc.position.set(-12.4, 0.12, -1.8);
  dinerNpc.rotation.y = Math.PI / 2;
  group.add(dinerNpc);
  const dinerBeacon = makeMiniBeacon(-10.8, -1.8, 0xf97316, '🍔 ไดเนอร์บัฟ ATK');
  group.add(dinerBeacon.group);
  stations.push({
    id: 'diner',
    label: 'กินชุดเบอร์เกอร์ไรเดอร์ (25G → HP/SP เต็ม + ATK +20%!)',
    icon: '🍔',
    x: -10.8,
    z: -1.8,
    r: 2.4,
    action: 'ramen_buff',
    mesh: dinerBeacon
  });

  // --- ZONE C: 🌀 TOKYO GATE WARP TERMINAL (Grand North Forecourt of 13_Glass!) ---
  const warpPad = makeZonePedestal(0, -21.2, 0xa855f7, '🌀 เลือกด่าน & วาร์ปออกรบ', 'warp');
  group.add(warpPad.group);
  stations.push({
    id: 'warp',
    label: 'เปิดแผนที่เลือกด่าน & วาร์ปออกรบ!',
    icon: '🌀',
    x: 0,
    z: -21.2,
    r: 3.1,
    action: 'stageModal',
    mesh: warpPad
  });

  // --- ZONE D: 🍜 RAMEN & RIDER CAFÉ (SW in front of 02_Ramen) ---
  const healPad = makeZonePedestal(-9.2, 20.0, 0x10b981, '🍜 คาเฟ่ & ราเมน • ฮีลฟรี', 'orb');
  group.add(healPad.group);
  placeModel(group, 'Rider_Cafe_Set.glb', { x: -11.6, y: 0.12, z: 16.4, rotY: Math.PI / 2, targetHeight: 1.35 });
  obstacles.push({ x: -11.6, z: 16.4, r: 1.25 });
  const baristaNpc = makeChibiNPC({ shirt: 0x059669, hair: 0x451a03, hat: 0x10b981 });
  baristaNpc.position.set(-12.0, 0.12, 20.0);
  baristaNpc.rotation.y = Math.PI / 2;
  group.add(baristaNpc);
  stations.push({
    id: 'heal',
    label: 'พักฟื้น HP/SP เต็มฟรี & ดูภารกิจสายฟรี',
    icon: '💚',
    x: -9.2,
    z: 20.0,
    r: 2.8,
    action: 'heal',
    tab: 'missions',
    mesh: healPad
  });

  // Interactive Hot Coffee & Milk Vending Row beside Ramen Shop!
  placeModel(group, 'Coffee_Cup_Machine.glb',      { x: -12.6, y: 0.12, z: 24.4, rotY: Math.PI / 2, targetHeight: 2.15 });
  placeModel(group, 'Milk_Glass_Front_Machine.glb', { x: -12.6, y: 0.12, z: 26.2, rotY: Math.PI / 2, targetHeight: 2.1 });
  obstacles.push({ x: -12.6, z: 24.4, r: 0.85 }, { x: -12.6, z: 26.2, r: 0.85 });
  const coffeeBeacon = makeMiniBeacon(-10.8, 25.3, 0x14b8a6, '☕ ตู้กาแฟ/นม DEF+');
  group.add(coffeeBeacon.group);
  stations.push({
    id: 'vending_coffee',
    label: 'กดกาแฟร้อน/นมไรเดอร์ (15G → +HP/SP & บัฟ DEF +25%!)',
    icon: '☕',
    x: -10.8,
    z: 25.3,
    r: 2.2,
    action: 'vending_coffee',
    mesh: coffeeBeacon
  });

  // South-West Arcade & Retro Vending Corner (in front of SW 07_Corner!)
  placeModel(group, 'Card_Battle_Arcade.glb',   { x: -12.5, y: 0.12, z: 30.8, rotY: Math.PI / 2, targetHeight: 2.3 });
  placeModel(group, 'Retro_Bottle_Machine.glb', { x: -12.5, y: 0.12, z: 33.2, rotY: Math.PI / 2, targetHeight: 2.1 });
  placeModel(group, 'Movie_Poster_Board.glb',   { x: -7.2,  y: 0.12, z: 34.4, rotY: Math.PI * 0.85, targetHeight: 2.35 });
  obstacles.push({ x: -12.5, z: 30.8, r: 0.95 }, { x: -12.5, z: 33.2, r: 0.85 }, { x: -7.2, z: 34.4, r: 0.85 });
  const arcadeSwBeacon = makeMiniBeacon(-10.4, 31.6, 0x8b5cf6, '🕹️ อาร์เคดใต้');
  group.add(arcadeSwBeacon.group);
  stations.push({
    id: 'arcade_sw',
    label: 'เล่นตู้อาร์เคดย่านใต้ (ฟรี! รับทอง + SP)',
    icon: '🕹️',
    x: -10.4,
    z: 31.6,
    r: 2.4,
    action: 'arcade',
    mesh: arcadeSwBeacon
  });

  // --- ZONE E: 🏪 24H CONBINI + DRINK MACHINES + PHONE BOOTH + DRIVER HALL (SE!) ---
  const conbiniBeacon = makeZonePedestal(9.6, 20.0, 0x22c55e, '🏪 คอนบินิ • ซื้อยา 20G', 'orb');
  group.add(conbiniBeacon.group);
  const clerkNpc = makeChibiNPC({ shirt: 0x0284c7, hair: 0x0f172a, hat: 0x22c55e });
  clerkNpc.position.set(12.2, 0.12, 20.0);
  clerkNpc.rotation.y = -Math.PI / 2;
  group.add(clerkNpc);
  stations.push({
    id: 'conbini',
    label: 'ซื้อยาฟื้นพลังที่คอนบินิ 24 ชม. (20G → 💊+1)',
    icon: '🏪',
    x: 9.6,
    z: 20.0,
    r: 2.6,
    action: 'conbini',
    mesh: conbiniBeacon
  });

  // Interactive Cold Drink Vending Row beside Conbini!
  placeModel(group, 'Street_Drink_Machine.glb', { x: 12.6, y: 0.12, z: 15.6, rotY: -Math.PI / 2, targetHeight: 2.25 });
  placeModel(group, 'Modern_Black_Machine.glb', { x: 12.6, y: 0.12, z: 17.2, rotY: -Math.PI / 2, targetHeight: 2.15 });
  placeModel(group, 'Slim_Drink_Machine.glb',   { x: 12.6, y: 0.12, z: 14.3, rotY: -Math.PI / 2, targetHeight: 2.0 });
  obstacles.push({ x: 12.6, z: 15.6, r: 0.85 }, { x: 12.6, z: 17.2, r: 0.85 }, { x: 12.6, z: 14.3, r: 0.75 });
  const drinkBeacon = makeMiniBeacon(10.8, 16.0, 0x38bdf8, '🥤 ตู้กดน้ำ SPD+');
  group.add(drinkBeacon.group);
  stations.push({
    id: 'vending_drink',
    label: 'กดเครื่องดื่มชูกำลังไรเดอร์ (15G → +HP/SP & บัฟวิ่งเร็ว +28%!)',
    icon: '🥤',
    x: 10.8,
    z: 16.0,
    r: 2.2,
    action: 'vending_speed',
    mesh: drinkBeacon
  });

  // Interactive Tokyo Phone Booth (Rider Hotline!)
  placeModel(group, 'Phone_Booth.glb', { x: 12.4, y: 0.12, z: 25.0, rotY: -Math.PI / 2, targetHeight: 2.65 });
  obstacles.push({ x: 12.4, z: 25.0, r: 0.85 });
  const phoneBeacon = makeMiniBeacon(10.6, 25.0, 0xec4899, '📞 สายด่วนไรเดอร์');
  group.add(phoneBeacon.group);
  stations.push({
    id: 'phone_se',
    label: 'โทรสายด่วนฐานทัพไรเดอร์ (รับโบนัสรายวัน / วาร์ปด่วน!)',
    icon: '📞',
    x: 10.6,
    z: 25.0,
    r: 2.2,
    action: 'phone',
    mesh: phoneBeacon
  });

  // Driver Collection & Status Hall (in front of SE 05_Tiled!)
  const hallPad = makeZonePedestal(9.6, 31.4, 0xe11d48, '🏆 เข็มขัดแปลงร่าง & สเตตัส', 'belt');
  group.add(hallPad.group);
  stations.push({
    id: 'drivers',
    label: 'เปิดคอลเลกชันเข็มขัด & อัปสเตตัส!',
    icon: '🎛️',
    x: 9.6,
    z: 31.4,
    r: 2.8,
    tab: 'drivers',
    mesh: hallPad
  });

  // --- ZONE F: 📦 WALKABLE EAST & WEST BACK ALLEYS (Vending Corners + Scavenge Crates!) ---
  // East Back Alley (between front row x=17.5 and back row x=34 -> clear walkway at x=25.8!)
  placeModel(group, 'Drink_Corner_With_Bins.glb', { x: 28.4, y: 0.12, z: -8.0, rotY: -Math.PI / 2, targetHeight: 2.2 });
  placeModel(group, 'Short_Drink_Machine.glb',    { x: 28.4, y: 0.12, z: -12.0, rotY: -Math.PI / 2, targetHeight: 1.75 });
  placeModel(group, 'Cardboard_Boxes.glb',        { x: 23.2, y: 0.12, z: -6.5, rotY: 0.4, targetHeight: 1.25 });
  obstacles.push({ x: 28.4, z: -8.0, r: 1.1 }, { x: 28.4, z: -12.0, r: 0.8 }, { x: 23.2, z: -6.5, r: 0.85 });
  const eastAlleyBeacon = makeMiniBeacon(25.8, -8.0, 0xfacc15, '📦 ค้นของในตรอก');
  group.add(eastAlleyBeacon.group);
  stations.push({
    id: 'alley_east',
    label: 'ค้นลังซัพพลายในตรอกตะวันออก (รับทอง & วัตถุดิบฟรี!)',
    icon: '📦',
    x: 25.8,
    z: -8.0,
    r: 2.4,
    action: 'alley_loot',
    mesh: eastAlleyBeacon
  });

  // West Back Alley (walkway at x=-25.8!)
  placeModel(group, 'Drink_Corner_With_Bins.glb', { x: -28.2, y: 0.12, z: 25.0, rotY: Math.PI / 2, targetHeight: 2.2 });
  placeModel(group, 'Phone_Booth.glb',            { x: -28.2, y: 0.12, z: 16.5, rotY: Math.PI / 2, targetHeight: 2.6 });
  placeModel(group, 'Cardboard_Boxes.glb',        { x: -23.2, y: 0.12, z: 26.2, rotY: -0.3, targetHeight: 1.25 });
  placeModel(group, 'Tyre_Stack.glb',             { x: -23.0, y: 0.12, z: 15.2, rotY: 0.5, targetHeight: 1.2 });
  obstacles.push({ x: -28.2, z: 25.0, r: 1.1 }, { x: -28.2, z: 16.5, r: 0.85 }, { x: -23.2, z: 26.2, r: 0.85 }, { x: -23.0, z: 15.2, r: 0.85 });
  const westAlleyBeacon = makeMiniBeacon(-25.8, 25.0, 0xfacc15, '📦 ค้นของในตรอก');
  group.add(westAlleyBeacon.group);
  stations.push({
    id: 'alley_west',
    label: 'ค้นลังซัพพลายในตรอกตะวันตก (รับทอง & วัตถุดิบฟรี!)',
    icon: '📦',
    x: -25.8,
    z: 25.0,
    r: 2.4,
    action: 'alley_loot',
    mesh: westAlleyBeacon
  });

  // ============================================================
  // 4. REAL TOKYO STREET FURNITURE (ALL 8 STREET MODELS!) & LUSH PLANTS
  // ============================================================
  const lampSpecs = [
    [-4.9, -18.0, 'Road_Lamp.glb', Math.PI / 2, true],
    [4.9,  -18.0, 'Road_Lamp.glb', -Math.PI / 2, true],
    [-4.9, -9.2,  'Path_Lamp.glb', Math.PI / 2, false],
    [4.9,  -9.2,  'Path_Lamp.glb', -Math.PI / 2, false],
    [-4.9, 2.2,   'Road_Lamp.glb', Math.PI / 2, true],
    [4.9,  2.2,   'Road_Lamp.glb', -Math.PI / 2, true],
    [-4.9, 15.8,  'Road_Lamp.glb', Math.PI / 2, true],
    [4.9,  15.8,  'Road_Lamp.glb', -Math.PI / 2, true],
    [-4.9, 29.5,  'Path_Lamp.glb', Math.PI / 2, false],
    [4.9,  29.5,  'Path_Lamp.glb', -Math.PI / 2, false],
    [-16.0, 4.9,  'Path_Lamp.glb', 0, false],
    [16.0,  4.9,  'Path_Lamp.glb', 0, false],
    [-16.0, 13.1, 'Path_Lamp.glb', Math.PI, false],
    [16.0,  13.1, 'Path_Lamp.glb', Math.PI, false]
  ];
  lampSpecs.forEach(([lx, lz, file, rot, hasLight]) => {
    placeModel(group, file, { x: lx, y: 0.12, z: lz, rotY: rot, targetHeight: file === 'Road_Lamp.glb' ? 4.9 : 3.6 });
    if (hasLight) {
      const pl = new THREE.PointLight(0xffdf80, 0, 20, 1.45);
      pl.position.set(lx, 4.5, lz);
      lampLights.push(pl);
      group.add(pl);
    }
  });

  // Guardrail Fences (Straight, Corners & End caps) + Chain Bollards around the Shibuya Intersection!
  [
    [-4.6, -10.5, Math.PI / 2], [4.6, -10.5, -Math.PI / 2],
    [-4.6, -0.5,  Math.PI / 2], [4.6, -0.5,  -Math.PI / 2],
    [-4.6, 20.5,  Math.PI / 2], [4.6, 20.5,  -Math.PI / 2],
    [-11.5, 5.2,  0],           [11.5, 5.2,  0],
    [-11.5, 12.8, Math.PI],     [11.5, 12.8, Math.PI]
  ].forEach(([fx, fz, rot]) => {
    placeModel(group, 'Road_Fence_Straight.glb', { x: fx, y: 0.12, z: fz, rotY: rot, targetHeight: 0.92 });
  });
  placeModel(group, 'Road_Fence_Corner_Left.glb',  { x: -4.8, y: 0.12, z: 5.0,  rotY: 0, targetHeight: 0.92 });
  placeModel(group, 'Road_Fence_Corner_Right.glb', { x: 4.8,  y: 0.12, z: 5.0,  rotY: 0, targetHeight: 0.92 });
  placeModel(group, 'Road_Fence_Corner_Right.glb', { x: -4.8, y: 0.12, z: 13.0, rotY: Math.PI, targetHeight: 0.92 });
  placeModel(group, 'Road_Fence_Corner_Left.glb',  { x: 4.8,  y: 0.12, z: 13.0, rotY: Math.PI, targetHeight: 0.92 });
  placeModel(group, 'Road_Fence_End.glb',          { x: -4.6, y: 0.12, z: -13.2, rotY: Math.PI / 2, targetHeight: 0.92 });
  placeModel(group, 'Road_Fence_End.glb',          { x: 4.6,  y: 0.12, z: -13.2, rotY: -Math.PI / 2, targetHeight: 0.92 });

  // Chain Bollards & Sections lining the North Forecourt Plaza
  [[-5.2, -20.5], [-5.2, -23.0], [5.2, -20.5], [5.2, -23.0]].forEach(([bx, bz]) => {
    placeModel(group, 'Chain_Bollard.glb', { x: bx, y: 0.12, z: bz, targetHeight: 0.92 });
  });
  placeModel(group, 'Chain_Section.glb', { x: -5.2, y: 0.12, z: -21.75, rotY: Math.PI / 2, targetHeight: 0.72 });
  placeModel(group, 'Chain_Section.glb', { x: 5.2,  y: 0.12, z: -21.75, rotY: Math.PI / 2, targetHeight: 0.72 });

  // Upgraded Lush Japanese Trees (occludable so Rider stays visible under foliage!)
  const trees = [
    [-6.2, -21.0, 'Tree_Ginkgo_Gold.glb',  5.3],
    [6.2,  -21.0, 'Tree_Maple_Red.glb',    5.0],
    [-6.4, -10.8, 'Tree_Camphor.glb',      5.4],
    [6.4,  -10.8, 'Tree_Ginkgo_Gold.glb',  5.2],
    [-6.4, 2.0,   'Tree_Maple_Red.glb',    4.8],
    [6.4,  2.0,   'Tree_Keyaki.glb',       5.2],
    [-6.4, 15.8,  'Tree_Ginkgo_Green.glb', 5.0],
    [6.4,  15.8,  'Tree_Maple_Red.glb',    4.9],
    [-6.2, 24.5,  'Tree_Camphor.glb',      5.3],
    [6.2,  24.5,  'Tree_Ginkgo_Gold.glb',  5.2],
    [-6.2, 35.5,  'Tree_Pine.glb',         5.1],
    [6.2,  35.5,  'Tree_Keyaki.glb',       5.1],
    [-25.5, 3.8,  'Tree_Ginkgo_Gold.glb',  4.9],
    [25.5,  3.8,  'Tree_Maple_Red.glb',    4.9],
    [-25.5, 14.2, 'Tree_Camphor.glb',      5.0],
    [25.5,  14.2, 'Tree_Ginkgo_Green.glb', 4.9]
  ];
  trees.forEach(([tx, tz, file, th], i) => {
    placeModel(group, file, {
      x: tx, y: 0.12, z: tz, rotY: i * 1.1, targetHeight: th, occludable: true, onPlaced: registerOccluder
    });
    obstacles.push({ x: tx, z: tz, r: 0.85 });
  });

  // Colorful Azaleas, Hydrangeas, Flower Pots, Bamboo & Hedges
  const bushes = [
    [-6.2, -18.8, 'Bush_Azalea_Pink.glb',      1.05],
    [6.2,  -18.8, 'Bush_Hydrangea_Blue.glb',   1.05],
    [-6.4, 0.2,   'Bush_Hydrangea_Purple.glb', 1.05],
    [6.4,  0.2,   'Bush_Azalea_Red.glb',       1.05],
    [-6.4, 17.8,  'Pot_Flower.glb',            1.05],
    [6.4,  17.8,  'Pot_Broadleaf_Terra.glb',   1.15],
    [-12.2, 4.2,  'Hedge_Flower_2.glb',        0.95],
    [12.2,  4.2,  'Hedge_Flower_2.glb',        0.95],
    [-12.2, 13.8, 'Hedge_Flower_2.glb',        0.95],
    [12.2,  13.8, 'Hedge_Flower_2.glb',        0.95],
    [-22.5, -21.5, 'Bamboo_Clump.glb',         3.2],
    [22.5,  -21.5, 'Bamboo_Clump.glb',         3.2],
    [-11.8, 22.4, 'Pot_Flower.glb',            1.0],
    [11.8,  22.4, 'Pot_Broadleaf_Terra.glb',   1.1]
  ];
  bushes.forEach(([bx, bz, file, bh]) => {
    placeModel(group, file, { x: bx, y: 0.12, z: bz, targetHeight: bh });
  });

  // Strolling Chibi Tokyo Citizens along North-South & East-West Sidewalks!
  const walkers = [
    { x1: -5.4, z1: -16.0, x2: -5.4, z2: 3.5,   speed: 1.4, phase: 0.15, cfg: { shirt: 0x3b82f6, hair: 0x1e293b } },
    { x1: 5.4,  z1: 3.5,   x2: 5.4,  z2: -16.0, speed: 1.3, phase: 0.6,  cfg: { shirt: 0xf43f5e, hair: 0x78350f } },
    { x1: -5.4, z1: 14.5,  x2: -5.4, z2: 34.0,  speed: 1.25, phase: 0.3, cfg: { shirt: 0x10b981, hair: 0x1e293b } },
    { x1: 5.4,  z1: 34.0,  x2: 5.4,  z2: 14.5,  speed: 1.45, phase: 0.8, cfg: { shirt: 0xf59e0b, hair: 0x451a03 } },
    { x1: -26.0, z1: 4.5,  x2: 26.0, z2: 4.5,   speed: 0.9, phase: 0.45, cfg: { shirt: 0xa855f7, hair: 0x0f172a } }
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

  // Drifting Sakura / Autumn Leaves gently falling across Tokyo!
  const petals = [];
  const petalGeo = new THREE.PlaneGeometry(0.18, 0.12);
  const petalMat = new THREE.MeshBasicMaterial({ color: 0xf9a8d4, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 48; i++) {
    const p = new THREE.Mesh(petalGeo, petalMat);
    p.position.set((Math.random() - 0.5) * 56, 1 + Math.random() * 9, (Math.random() - 0.5) * 62);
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
        p.mesh.position.y = 9.5;
        p.mesh.position.x = (Math.random() - 0.5) * 56;
      }
    }
  });

  // Named city landmark destinations for Quick-Walk Bar (with clean crosswalk entryZ!)
  const buildings = [
    { id: 'summon_hall',   name: 'โซน Summon กาชาอีเว้น', icon: '🎰', cx: 9.2,  cz: -14.0, entryZ: -15.5, tab: 'gacha' },
    { id: 'rider_lab',     name: 'โรงช่างคราฟต์เข็มขัด',  icon: '🛠️', cx: -9.2, cz: -14.0, entryZ: -15.5, tab: 'craft' },
    { id: 'warp_station',  name: 'ลานวาร์ปโตเกียว',        icon: '🌀', cx: 0,    cz: -20.5, entryZ: -20.5, tab: 'stageModal' },
    { id: 'rider_cafe',    name: 'ร้านราเมน & คาเฟ่ฮีล',   icon: '🍜', cx: -9.2, cz: 20.0,  entryZ: 13.9,  tab: 'missions' },
    { id: 'conbini_shop',  name: 'ร้านคอนบินิ 24 ชม.',     icon: '🏪', cx: 9.6,  cz: 20.0,  entryZ: 13.9,  tab: null },
    { id: 'rider_hall',    name: 'เข็มขัดแปลงร่าง & สเตตัส', icon: '🏆', cx: 9.6,  cz: 31.4,  entryZ: 26.5,  tab: 'drivers' },
    { id: 'arcade_corner', name: 'โซนตู้เกม & ตู้กดน้ำ',    icon: '🕹️', cx: 10.6, cz: -7.5,  entryZ: -4.5,  tab: null }
  ];

  // Exact road vs raised sidewalk elevation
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
