import * as THREE from 'three';
import { DRIVERS, TOKYO_HALF } from './data.js';
import { createChibiRider } from './models.js';
import { placeFBX } from './assetLoader.js';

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

  // Deep grout mortar base
  c.fillStyle = '#242933';
  c.fillRect(0, 0, 512, 512);

  // Staggered Japanese slate stone tiles (4x8 pattern with natural shade variation)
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

      // Crisp subtle top-left highlight & bottom-right stone bevel
      c.fillStyle = 'rgba(255,255,255,0.08)';
      c.fillRect(x + 3, r * rowH + 3, w - 6, 4);
      c.fillRect(x + 3, r * rowH + 3, 4, rowH - 6);
      c.fillStyle = 'rgba(0,0,0,0.16)';
      c.fillRect(x + 3, (r + 1) * rowH - 7, w - 6, 4);

      // Fine slate grain speckles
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
  tex.repeat.set(9, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeAsphaltTexture() {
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
  tex.repeat.set(2, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloatingLabel(text, accentHex) {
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
  c.font = '900 30px system-ui, -apple-system, "Noto Sans Thai", sans-serif';
  c.fillText(text, cv.width / 2, cv.height / 2 + 2, cv.width - 64);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.scale.set(4.5, 0.98, 1);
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
  g.position.set(x, 0.08, z);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.95, 0.16, 8),
    mat(0x1e293b, { roughness: 0.35, metalness: 0.5 })
  );
  base.position.y = 0.08;
  base.receiveShadow = true;

  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.62, 0.065, 8, 32),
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
      new THREE.OctahedronGeometry(0.44, 0),
      mat(colorHex, { emissive: colorHex, emissiveIntensity: 1.35, roughness: 0.15 })
    );
    prop.position.y = 1.3;
  }

  const label = makeFloatingLabel(iconText, colorHex);
  label.position.set(0, 2.85, 0);

  g.add(base, glowRing, prop, label);
  return { group: g, glowRing, prop, label };
}

// ============================================================
// MAIN TOKYO STREET & SLATE PLAZA (100% USER'S REAL 3D MODELS!)
// ============================================================
export function buildTokyoMetropolis() {
  const group = new THREE.Group();
  const obstacles = [];
  const boxObstacles = [];
  const stations = [];
  const lampLights = [];
  const winMats = [];
  const animCallbacks = [];

  // 1. NEW SLATE STONE FLAGSTONE PLAZA FLOOR & TOKYO BOULEVARD!
  const slateTex = makeSlateFlagstoneTexture();
  const slateGround = new THREE.Mesh(
    new THREE.BoxGeometry(TOKYO_HALF * 2 + 16, 0.6, TOKYO_HALF * 2 + 16),
    new THREE.MeshStandardMaterial({ map: slateTex, roughness: 0.72, metalness: 0.08 })
  );
  slateGround.position.y = -0.3;
  slateGround.receiveShadow = true;
  group.add(slateGround);

  // Raised Slate Stone Sidewalk Platforms (East & West promenades with crisp curb edges)
  const curbMat = mat(0x94a3b8, { roughness: 0.65, metalness: 0.1 });
  const makeSidewalk = (cx, cz, w, d) => {
    const tex = slateTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(Math.max(2, Math.round(w / 4)), Math.max(2, Math.round(d / 4)));
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.12, d),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.68, metalness: 0.08 })
    );
    slab.position.set(cx, 0.06, cz);
    slab.receiveShadow = true;
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, d), curbMat);
    curb.position.set(cx > 0 ? cx - w / 2 : cx + w / 2, 0.07, cz);
    curb.receiveShadow = true;
    group.add(slab, curb);
  };
  makeSidewalk(-16.5, 2.0, 24.0, 56.0);
  makeSidewalk(16.5, 2.0, 24.0, 56.0);

  // Central Tokyo Boulevard Asphalt Road (x = -4.5 .. 4.5)
  const asphaltTex = makeAsphaltTexture();
  const roadNS = new THREE.Mesh(
    new THREE.PlaneGeometry(8.8, TOKYO_HALF * 2 + 12),
    new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.9 })
  );
  roadNS.rotation.x = -Math.PI / 2;
  roadNS.position.y = 0.015;
  roadNS.receiveShadow = true;
  group.add(roadNS);

  // Crisp White Road Edge Lines, Center Dashes, Zebra Crosswalks & Yellow Tactile Guides
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const yellowMat = mat(0xfacc15, { roughness: 0.7 });
  [-4.1, 4.1].forEach(ex => {
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.16, TOKYO_HALF * 2 + 8), whiteMat);
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(ex, 0.024, 0);
    group.add(edge);
  });
  for (let z = -20; z <= 24; z += 3.2) {
    if (Math.abs(z - 1.5) < 3.0 || Math.abs(z - 12.5) < 2.6 || Math.abs(z + 11.5) < 2.6) continue;
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 1.5), whiteMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.025, z);
    group.add(dash);
  }

  const addCrosswalk = cz => {
    for (let i = -3; i <= 3; i++) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 2.3), whiteMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(i * 1.12, 0.026, cz);
      group.add(stripe);
    }
    [-4.65, 4.65].forEach(tx => {
      const tact = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.03, 2.8), yellowMat);
      tact.position.set(tx, 0.13, cz);
      group.add(tact);
    });
  };
  addCrosswalk(-11.2);
  addCrosswalk(1.5);
  addCrosswalk(12.5);

  // North Slate Forecourt Plaza right in front of the towering Glass Skyscraper!
  const northPlaza = new THREE.Mesh(
    new THREE.BoxGeometry(11.5, 0.12, 8.5),
    new THREE.MeshStandardMaterial({ map: slateTex, roughness: 0.65, metalness: 0.1 })
  );
  northPlaza.position.set(0, 0.06, -16.8);
  northPlaza.receiveShadow = true;
  group.add(northPlaza);

  // ============================================================
  // 2. USER'S REAL 3D TOKYO BUILDINGS (ALL OLD BLOCKY BUILDINGS REMOVED!)
  // ============================================================
  const addRealBuilding = (file, { x, z, rotY = 0, targetHeight, colW, colD }) => {
    placeFBX(group, file, { x, y: 0.12, z, rotY, targetHeight });
    if (colW && colD) {
      boxObstacles.push({
        minX: x - colW / 2,
        maxX: x + colW / 2,
        minZ: z - colD / 2,
        maxZ: z + colD / 2
      });
    }
  };

  // --- NORTH END HERO SKYLINE (matching 5_street.png!) ---
  addRealBuilding('13_Glass_Whole.fbx',  { x: 0,     z: -24.0, rotY: 0, targetHeight: 23.0, colW: 9.2, colD: 7.4 });
  addRealBuilding('12_Hotel_Whole.fbx',  { x: -14.8, z: -23.0, rotY: 0, targetHeight: 17.5, colW: 10.0, colD: 7.5 });
  addRealBuilding('09_Pencil_Whole.fbx', { x: 14.2,  z: -22.2, rotY: 0, targetHeight: 15.0, colW: 8.4, colD: 7.2 });

  // --- EAST SIDE OF BOULEVARD (facing West onto the Slate Promenade) ---
  addRealBuilding('07_Corner_Whole.fbx',   { x: 17.5, z: -7.5, rotY: -Math.PI / 2, targetHeight: 10.8, colW: 8.2, colD: 8.2 });
  addRealBuilding('06_Bookshop_Whole.fbx', { x: 17.8, z: 3.8,  rotY: -Math.PI / 2, targetHeight: 10.4, colW: 8.4, colD: 8.2 });
  addRealBuilding('01_Conbini_Whole.fbx',  { x: 17.2, z: 14.8, rotY: -Math.PI / 2, targetHeight: 5.2,  colW: 8.2, colD: 8.2 });

  // --- WEST SIDE OF BOULEVARD (facing East onto the Slate Promenade) ---
  addRealBuilding('03_Shophouse_Whole.fbx', { x: -17.2, z: -7.5, rotY: Math.PI / 2, targetHeight: 7.6, colW: 7.8, colD: 7.8 });
  addRealBuilding('04_Diner_Whole.fbx',     { x: -17.6, z: 3.8,  rotY: Math.PI / 2, targetHeight: 8.8, colW: 8.2, colD: 8.2 });
  addRealBuilding('02_Ramen_Whole.fbx',     { x: -16.8, z: 14.5, rotY: Math.PI / 2, targetHeight: 6.4, colW: 7.8, colD: 7.8 });

  // ============================================================
  // 3. INTERACTIVE ZONES USING USER'S REAL 3D PROPS (WITH COLLIDERS HIDDEN!)
  // ============================================================

  // --- ZONE A: 🎰 SUMMON GACHA ARCADE PLAZA (East-North in front of 07_Corner!) ---
  const summonPad = makeZonePedestal(9.2, -7.2, 0x38bdf8, '🎰 Summon กาชาอีเว้น', 'orb');
  group.add(summonPad.group);
  // Real 3D Capsule Machines, Card Battle Arcade, Capsule Cart & Movie Poster Board!
  placeFBX(group, 'Capsule_Machines.fbx',          { x: 12.2, y: 0.12, z: -9.8, rotY: 0, targetHeight: 2.1 });
  placeFBX(group, 'Low_Double_Sided_Machines.fbx', { x: 12.2, y: 0.12, z: -4.4, rotY: -Math.PI / 2, targetHeight: 1.65 });
  placeFBX(group, 'Card_Battle_Arcade.fbx',        { x: 12.5, y: 0.12, z: -7.2, rotY: -Math.PI / 2, targetHeight: 2.25 });
  placeFBX(group, 'Movie_Poster_Board.fbx',        { x: 6.8,  y: 0.12, z: -11.0, rotY: Math.PI * 0.18, targetHeight: 2.35 });
  placeFBX(group, 'Capsule_Cart.fbx',              { x: 7.2,  y: 0.12, z: -3.2, rotY: -Math.PI * 0.35, targetHeight: 1.9 });
  obstacles.push(
    { x: 12.2, z: -9.8, r: 1.1 },
    { x: 12.5, z: -7.2, r: 1.0 },
    { x: 12.2, z: -4.4, r: 1.0 },
    { x: 6.8,  z: -11.0, r: 0.9 },
    { x: 7.2,  z: -3.2, r: 0.95 }
  );

  // 3 Mini Holographic Limited SSR Rider Display Pedestals flanking the Summon Altar!
  ['overlord', 'eclipse', 'cyber'].forEach((id, idx) => {
    const drv = DRIVERS.find(d => d.id === id) || DRIVERS[0];
    const px = 7.4 + idx * 1.8;
    const pz = -1.4;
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
    z: -7.2,
    r: 2.8,
    tab: 'gacha',
    mesh: summonPad
  });

  // --- ZONE B: 🛠️ RIDER CRAFT WORKSHOP (West-North in front of 03_Shophouse!) ---
  const craftPad = makeZonePedestal(-9.2, -7.2, 0xf59e0b, '🛠️ โรงช่างคราฟต์เข็มขัด', 'belt');
  group.add(craftPad.group);
  const bike = makeRiderMotorcycle();
  bike.position.set(-11.2, 0.12, -3.2);
  bike.rotation.y = Math.PI * 0.35;
  group.add(bike);
  obstacles.push({ x: -11.2, z: -3.2, r: 1.35 });
  const chiefNpc = makeChibiNPC({ shirt: 0xd97706, hair: 0xe2e8f0, hat: 0xf59e0b });
  chiefNpc.position.set(-12.2, 0.12, -7.2);
  chiefNpc.rotation.y = Math.PI / 2;
  group.add(chiefNpc);
  stations.push({
    id: 'craft',
    label: 'เปิดโต๊ะคราฟต์ไอเทม & สร้างเข็มขัด',
    icon: '🛠️',
    x: -9.2,
    z: -7.2,
    r: 2.8,
    tab: 'craft',
    mesh: craftPad
  });

  // --- ZONE C: 🌀 TOKYO GATE WARP TERMINAL (North Plaza in front of 13_Glass!) ---
  const warpPad = makeZonePedestal(0, -15.5, 0xa855f7, '🌀 เลือกด่าน & วาร์ปออกรบ', 'warp');
  group.add(warpPad.group);
  stations.push({
    id: 'warp',
    label: 'เปิดแผนที่เลือกด่าน & วาร์ปออกรบ!',
    icon: '🌀',
    x: 0,
    z: -15.5,
    r: 3.1,
    action: 'stageModal',
    mesh: warpPad
  });

  // --- ZONE D: ☕ RIDER CAFÉ, HEAL & MISSIONS (West-South in front of 02_Ramen!) ---
  const healPad = makeZonePedestal(-8.8, 14.5, 0x10b981, '☕ คาเฟ่ • ฮีล & ภารกิจ', 'orb');
  group.add(healPad.group);
  placeFBX(group, 'Rider_Cafe_Set.fbx',     { x: -11.6, y: 0.12, z: 11.2, rotY: Math.PI / 2, targetHeight: 1.35 });
  placeFBX(group, 'Coffee_Cup_Machine.fbx', { x: -12.4, y: 0.12, z: 16.5, rotY: Math.PI / 2, targetHeight: 2.15 });
  placeFBX(group, 'Pot_Flower.fbx',         { x: -6.4,  y: 0.12, z: 17.0, targetHeight: 1.05 });
  obstacles.push({ x: -11.6, z: 11.2, r: 1.3 }, { x: -12.4, z: 16.5, r: 0.9 });
  const baristaNpc = makeChibiNPC({ shirt: 0x059669, hair: 0x451a03, hat: 0x10b981 });
  baristaNpc.position.set(-11.8, 0.12, 14.5);
  baristaNpc.rotation.y = Math.PI / 2;
  group.add(baristaNpc);

  stations.push({
    id: 'heal',
    label: 'พักฟื้น HP/SP เต็ม & ดูภารกิจสายฟรี',
    icon: '💚',
    x: -8.8,
    z: 14.5,
    r: 2.8,
    action: 'heal',
    tab: 'missions',
    mesh: healPad
  });

  // --- ZONE E: 🏆 HENSHIN DRIVERS & STATS (East-South in front of 01_Conbini!) ---
  const hallPad = makeZonePedestal(8.8, 14.5, 0xe11d48, '🏆 เข็มขัดแปลงร่าง & สเตตัส', 'belt');
  group.add(hallPad.group);
  placeFBX(group, 'Street_Drink_Machine.fbx', { x: 12.0, y: 0.12, z: 11.4, rotY: -Math.PI / 2, targetHeight: 2.25 });
  placeFBX(group, 'Phone_Booth.fbx',          { x: 12.0, y: 0.12, z: 17.4, rotY: -Math.PI / 2, targetHeight: 2.65 });
  obstacles.push({ x: 12.0, z: 11.4, r: 0.9 }, { x: 12.0, z: 17.4, r: 0.9 });
  stations.push({
    id: 'drivers',
    label: 'เปิดคอลเลกชันเข็มขัด & อัปสเตตัส!',
    icon: '🎛️',
    x: 8.8,
    z: 14.5,
    r: 2.8,
    tab: 'drivers',
    mesh: hallPad
  });

  // ============================================================
  // 4. USER'S REAL TOKYO STREET FURNITURE & UPGRADED PLANTS!
  // ============================================================
  // Street Lamps lining the Tokyo Boulevard (with 4 shared PointLights for Night Mode!)
  const lampSpecs = [
    [-4.9, -12.5, 'Road_Lamp.fbx', Math.PI / 2, true],
    [4.9,  -12.5, 'Road_Lamp.fbx', -Math.PI / 2, true],
    [-4.9, -1.5,  'Path_Lamp.fbx', Math.PI / 2, false],
    [4.9,  -1.5,  'Path_Lamp.fbx', -Math.PI / 2, false],
    [-4.9, 6.2,   'Road_Lamp.fbx', Math.PI / 2, true],
    [4.9,  6.2,   'Road_Lamp.fbx', -Math.PI / 2, true],
    [-4.9, 17.2,  'Path_Lamp.fbx', Math.PI / 2, false],
    [4.9,  17.2,  'Path_Lamp.fbx', -Math.PI / 2, false]
  ];
  lampSpecs.forEach(([lx, lz, file, rot, hasLight]) => {
    placeFBX(group, file, { x: lx, y: 0.12, z: lz, rotY: rot, targetHeight: file === 'Road_Lamp.fbx' ? 4.8 : 3.6 });
    if (hasLight) {
      const pl = new THREE.PointLight(0xffdf80, 0, 18, 1.45);
      pl.position.set(lx, 4.4, lz);
      lampLights.push(pl);
      group.add(pl);
    }
  });

  // Guardrail Fences & Chain Bollards along road curbs (leaving wide gaps at crosswalks)
  [
    [-4.55, -6.5, Math.PI / 2], [4.55, -6.5, -Math.PI / 2],
    [-4.55, 7.2,  Math.PI / 2], [4.55, 7.2,  -Math.PI / 2]
  ].forEach(([fx, fz, rot]) => {
    placeFBX(group, 'Road_Fence_Straight.fbx', { x: fx, y: 0.12, z: fz, rotY: rot, targetHeight: 0.92 });
  });
  [[-4.6, -2.5], [4.6, -2.5], [-4.6, 4.5], [4.6, 4.5]].forEach(([bx, bz]) => {
    placeFBX(group, 'Chain_Bollard.fbx', { x: bx, y: 0.12, z: bz, targetHeight: 0.92 });
  });

  // Upgraded Lush Japanese Trees (from Raider_New_Plants.zip!) & Flowering Bushes
  const trees = [
    [-6.0, -14.8, 'Tree_Ginkgo_Gold.fbx', 5.2],
    [6.0,  -14.8, 'Tree_Maple_Red.fbx',   4.8],
    [-6.2, 4.2,   'Tree_Camphor.fbx',     5.4],
    [6.2,  4.2,   'Tree_Ginkgo_Gold.fbx', 5.2],
    [-6.0, 20.5,  'Tree_Maple_Red.fbx',   4.9],
    [6.0,  20.5,  'Tree_Camphor.fbx',     5.2],
    [-11.8, 0.2,  'Tree_Ginkgo_Gold.fbx', 4.6],
    [11.8,  0.2,  'Tree_Maple_Red.fbx',   4.4]
  ];
  trees.forEach(([tx, tz, file, th], i) => {
    placeFBX(group, file, { x: tx, y: 0.12, z: tz, rotY: i * 1.1, targetHeight: th });
    obstacles.push({ x: tx, z: tz, r: 0.9 });
  });

  const bushes = [
    [-6.0, -12.6, 'Bush_Azalea_Pink.fbx', 1.05],
    [6.0,  -12.6, 'Bush_Hydrangea_Blue.fbx', 1.05],
    [-6.2, 6.2,   'Bush_Hydrangea_Blue.fbx', 1.05],
    [6.2,  6.2,   'Bush_Azalea_Pink.fbx', 1.05],
    [-11.5, 8.2,  'Hedge_Flower_2.fbx', 0.95],
    [11.5,  8.2,  'Hedge_Flower_2.fbx', 0.95]
  ];
  bushes.forEach(([bx, bz, file, bh]) => {
    placeFBX(group, file, { x: bx, y: 0.12, z: bz, targetHeight: bh });
  });

  // Strolling Chibi Tokyo Citizens along the Slate Sidewalks
  const walkers = [
    { x1: -5.4, z1: -10.5, x2: -5.4, z2: 18.0, speed: 1.5, phase: 0.15, cfg: { shirt: 0x3b82f6, hair: 0x1e293b } },
    { x1: 5.4,  z1: 18.0,  x2: 5.4,  z2: -10.5, speed: 1.35, phase: 0.6, cfg: { shirt: 0xf43f5e, hair: 0x78350f } }
  ];
  walkers.forEach(w => {
    const npc = makeChibiNPC(w.cfg);
    group.add(npc);
    animCallbacks.push(t => {
      const u = (Math.sin(t * 0.2 * w.speed + w.phase * 6) + 1) * 0.5;
      const nx = w.x1 + (w.x2 - w.x1) * u;
      const nz = w.z1 + (w.z2 - w.z1) * u;
      const dir = Math.cos(t * 0.2 * w.speed + w.phase * 6) >= 0 ? 0 : Math.PI;
      npc.position.set(nx, 0.12 + Math.abs(Math.sin(t * 7)) * 0.08, nz);
      npc.rotation.y = Math.atan2(w.x2 - w.x1, w.z2 - w.z1) + dir;
    });
  });

  // Drifting Sakura / Autumn Leaves gently falling across Tokyo!
  const petals = [];
  const petalGeo = new THREE.PlaneGeometry(0.18, 0.12);
  const petalMat = new THREE.MeshBasicMaterial({ color: 0xf9a8d4, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 36; i++) {
    const p = new THREE.Mesh(petalGeo, petalMat);
    p.position.set((Math.random() - 0.5) * 34, 1 + Math.random() * 8, (Math.random() - 0.5) * 38);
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
        p.mesh.position.y = 8.5;
        p.mesh.position.x = (Math.random() - 0.5) * 34;
      }
    }
  });

  // Named city landmark coordinates for Quick-Walk Bar
  const buildings = [
    { id: 'summon_hall', name: 'โซน Summon กาชาอีเว้น', icon: '🎰', cx: 9.2, cz: -7.2 },
    { id: 'rider_lab',   name: 'โรงช่างคราฟต์เข็มขัด', icon: '🛠️', cx: -9.2, cz: -7.2 },
    { id: 'warp_station', name: 'ลานวาร์ปโตเกียว', icon: '🌀', cx: 0, cz: -15.5 },
    { id: 'rider_cafe',  name: 'คาเฟ่ไรเดอร์ & ฮีล', icon: '☕', cx: -8.8, cz: 14.5 },
    { id: 'rider_hall',  name: 'เข็มขัดแปลงร่าง & สเตตัส', icon: '🏆', cx: 8.8, cz: 14.5 }
  ];

  return {
    group,
    halfSize: TOKYO_HALF,
    obstacles,
    boxObstacles,
    stations,
    buildings,
    lampLights,
    winMats,
    updateWorld(t, dt) {
      for (const cb of animCallbacks) cb(t, dt);
      for (const st of stations) {
        if (st.mesh?.label) st.mesh.label.position.y = 2.85 + Math.sin(t * 2.6 + st.x) * 0.12;
      }
      return null;
    }
  };
}
