import * as THREE from 'three';
import { DRIVERS, TOKYO_HALF } from './data.js';
import { createChibiRider } from './models.js';
import { placeFBX } from './assetLoader.js';

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.6,
    metalness: opts.metalness ?? 0.15,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1
  });
}

// ============================================================
// PROCEDURAL CANVAS TEXTURES (Crisp Neon Signs & Floating Labels)
// ============================================================
function makeSignTexture({ title, sub = '', bg = '#0f172a', border = '#38bdf8', titleCol = '#ffffff', subCol = '#fde047' }) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 160;
  const c = cv.getContext('2d');

  // Background panel
  c.fillStyle = bg;
  c.fillRect(0, 0, cv.width, cv.height);

  // Glowing double neon border
  c.strokeStyle = border;
  c.lineWidth = 10;
  c.strokeRect(10, 10, cv.width - 20, cv.height - 20);
  c.strokeStyle = '#ffffff';
  c.lineWidth = 2;
  c.strokeRect(18, 18, cv.width - 36, cv.height - 36);

  // Main Title
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = titleCol;
  c.shadowColor = border;
  c.shadowBlur = 16;
  c.font = '900 42px system-ui, -apple-system, sans-serif';
  c.fillText(title, cv.width / 2, sub ? 64 : 80, cv.width - 64);

  if (sub) {
    c.shadowBlur = 8;
    c.fillStyle = subCol;
    c.font = '800 25px system-ui, -apple-system, "Noto Sans Thai", sans-serif';
    c.fillText(sub, cv.width / 2, 116, cv.width - 64);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloatingLabel(text, accentHex) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 112;
  const c = cv.getContext('2d');
  const accent = `#${accentHex.toString(16).padStart(6, '0')}`;

  // Pill background
  c.fillStyle = 'rgba(10, 15, 29, 0.86)';
  c.beginPath();
  c.roundRect(16, 16, cv.width - 32, cv.height - 32, 40);
  c.fill();
  c.lineWidth = 6;
  c.strokeStyle = accent;
  c.stroke();

  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 32px system-ui, -apple-system, "Noto Sans Thai", sans-serif';
  c.fillText(text, cv.width / 2, cv.height / 2 + 2);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(spMat);
  sprite.scale.set(4.6, 1.0, 1);
  sprite.renderOrder = 10;
  return sprite;
}

function makeCheckeredFloorTexture(colA, colB, tilesX = 12, tilesY = 12) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const c = cv.getContext('2d');
  const tw = cv.width / tilesX;
  const th = cv.height / tilesY;
  for (let y = 0; y < tilesY; y++) {
    for (let x = 0; x < tilesX; x++) {
      c.fillStyle = (x + y) % 2 === 0 ? colA : colB;
      c.fillRect(x * tw, y * th, tw + 0.5, th + 0.5);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================
// CHIBI NPC, MOTORCYCLE & TOKYO PROPS
// ============================================================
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

  // Tires
  const tireGeo = new THREE.TorusGeometry(0.36, 0.14, 10, 18);
  const fWheel = new THREE.Mesh(tireGeo, dark);
  fWheel.rotation.y = Math.PI / 2;
  fWheel.position.set(0, 0.48, 0.82);
  fWheel.castShadow = true;
  const bWheel = fWheel.clone();
  bWheel.position.z = -0.78;

  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10);
  const fRim = new THREE.Mesh(rimGeo, chrome);
  fRim.rotation.z = Math.PI / 2;
  fRim.position.copy(fWheel.position);
  const bRim = fRim.clone();
  bRim.position.copy(bWheel.position);

  // Chassis & Cowling
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 1.45), red);
  chassis.position.set(0, 0.72, 0);
  chassis.castShadow = true;
  const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.85, 8), red);
  cowl.rotation.x = Math.PI * 0.38;
  cowl.position.set(0, 0.94, 0.68);
  cowl.castShadow = true;

  // Windshield & Twin Bug-Eye Headlights
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.32), mat(0x38bdf8, { transparent: true, opacity: 0.65, roughness: 0.1 }));
  visor.position.set(0, 1.16, 0.56);
  visor.rotation.x = -0.45;
  const hL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), glow);
  hL.position.set(-0.13, 0.9, 1.02);
  const hR = hL.clone();
  hR.position.x = 0.13;

  // Seat & Twin Chrome Exhausts
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.68), dark);
  seat.position.set(0, 0.98, -0.25);
  const ex1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.95, 8), chrome);
  ex1.rotation.x = Math.PI * 0.44;
  ex1.position.set(-0.26, 0.66, -0.68);
  const ex2 = ex1.clone();
  ex2.position.x = 0.26;

  // Display plinth
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 0.12, 20), mat(0x1e293b, { metalness: 0.4 }));
  plinth.position.y = 0.06;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.04, 8, 28), mat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 0.9 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.13;

  g.add(plinth, ring, fWheel, bWheel, fRim, bRim, chassis, cowl, visor, hL, hR, seat, ex1, ex2);
  return g;
}

function makeVendingMachine(colorHex = 0xdc2626) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.95, 0.72), mat(colorHex, { roughness: 0.35, metalness: 0.25 }));
  body.position.y = 0.98;
  body.castShadow = true;
  const display = new THREE.Mesh(
    new THREE.BoxGeometry(0.74, 0.95, 0.06),
    mat(0xe0f2fe, { emissive: 0xbae6fd, emissiveIntensity: 0.75, roughness: 0.15 })
  );
  display.position.set(0, 1.26, 0.35);
  // Mini drink can rows
  const rowCols = [0xef4444, 0x22c55e, 0x38bdf8];
  rowCols.forEach((rc, i) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.08), mat(rc, { emissive: rc, emissiveIntensity: 0.4 }));
    strip.position.set(0, 1.52 - i * 0.26, 0.36);
    g.add(strip);
  });
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.08), mat(0x0f172a));
  slot.position.set(0, 0.42, 0.35);
  g.add(body, display, slot);
  return g;
}

function makeGachaponUnit(accentColor = 0x38bdf8) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.72), mat(accentColor, { roughness: 0.3 }));
  base.position.y = 0.46;
  base.castShadow = true;
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), mat(0xfacc15, { metalness: 0.5 }));
  dial.rotation.x = Math.PI / 2;
  dial.position.set(0, 0.58, 0.38);
  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.08), mat(0x111827));
  chute.position.set(0, 0.26, 0.36);
  const dome = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.74, 0.68),
    mat(0xe0f2fe, { transparent: true, opacity: 0.42, roughness: 0.08, metalness: 0.1 })
  );
  dome.position.y = 1.28;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.12, 0.74), mat(accentColor));
  cap.position.y = 1.68;
  g.add(base, dial, chute, dome, cap);

  // Colorful gacha capsules inside dome
  const ballCols = [0xef4444, 0xfbbf24, 0x38bdf8, 0xa855f7, 0x10b981];
  for (let i = 0; i < 7; i++) {
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 6),
      mat(ballCols[i % ballCols.length], { roughness: 0.2, emissive: ballCols[i % ballCols.length], emissiveIntensity: 0.25 })
    );
    ball.position.set(((i % 3) - 1) * 0.18, 1.05 + Math.floor(i / 3) * 0.17, ((i % 2) - 0.5) * 0.18);
    g.add(ball);
  }
  return g;
}

function makeSakuraTreeLush() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 1.8, 8), mat(0x4a3228, { roughness: 0.85 }));
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  g.add(trunk);

  // Planter curb base
  const curb = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.88, 0.22, 12), mat(0x64748b, { roughness: 0.8 }));
  curb.position.y = 0.11;
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.24, 12), mat(0x3f2e21));
  soil.position.y = 0.12;
  g.add(curb, soil);

  // Multi-puff pink blossom canopy
  const puffs = [
    [0, 2.45, 0, 1.25, 0xf9a8d4],
    [-0.75, 2.15, 0.4, 0.9, 0xf472b6],
    [0.78, 2.2, -0.3, 0.92, 0xfbcfe8],
    [0.2, 2.2, 0.75, 0.85, 0xf9a8d4],
    [-0.3, 2.3, -0.72, 0.88, 0xf472b6]
  ];
  puffs.forEach(([x, y, z, r, col]) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat(col, { roughness: 0.78 }));
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
  });
  return g;
}

function makePlazaFountain() {
  const g = new THREE.Group();
  const stone = mat(0xcbd5e1, { roughness: 0.45, metalness: 0.15 });
  const waterMat = mat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.55, roughness: 0.1, transparent: true, opacity: 0.86 });
  const gold = mat(0xfbbf24, { roughness: 0.2, metalness: 0.75, emissive: 0xd97706, emissiveIntensity: 0.35 });

  const outerRim = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.5, 0.48, 24), stone);
  outerRim.position.y = 0.24;
  outerRim.castShadow = true;
  outerRim.receiveShadow = true;
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(2.12, 2.12, 0.42, 24), waterMat);
  pool.position.y = 0.27;

  const midCol = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 1.2, 16), stone);
  midCol.position.y = 0.65;
  const upperBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.65, 0.32, 20), stone);
  upperBowl.position.y = 1.28;
  upperBowl.castShadow = true;
  const upperWater = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.35, 20), waterMat);
  upperWater.position.y = 1.31;

  // Golden Kamen Rider Emblem Spire on top
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), gold);
  crest.position.y = 2.15;
  crest.castShadow = true;
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.05, 8, 24), gold);
  halo.position.y = 2.15;

  const ripple = new THREE.Mesh(
    new THREE.RingGeometry(1.2, 1.95, 24),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  ripple.rotation.x = -Math.PI / 2;
  ripple.position.y = 0.5;

  g.add(outerRim, pool, midCol, upperBowl, upperWater, crest, halo, ripple);
  return { group: g, crest, halo, ripple };
}

function makeTokyoTowerGrand() {
  const g = new THREE.Group();
  const red = mat(0xe11d48, { roughness: 0.35, metalness: 0.4, emissive: 0x9f1239, emissiveIntensity: 0.25 });
  const white = mat(0xf8fafc, { roughness: 0.35, metalness: 0.25, emissive: 0xe2e8f0, emissiveIntensity: 0.18 });
  const deckGlow = mat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.1 });

  // 4 sweeping lattice legs
  [[-2.8, -2.8], [2.8, -2.8], [-2.8, 2.8], [2.8, 2.8]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.52, 9.5, 8), red);
    leg.position.set(lx * 0.68, 4.4, lz * 0.68);
    leg.rotation.z = lx > 0 ? 0.24 : -0.24;
    leg.rotation.x = lz > 0 ? -0.24 : 0.24;
    g.add(leg);
  });

  const lower = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.8, 7, 4), red);
  lower.position.y = 5.5;
  lower.rotation.y = Math.PI / 4;
  const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.35, 4.2), white);
  mainDeck.position.y = 9.2;
  const mainDeckWin = new THREE.Mesh(new THREE.BoxGeometry(4.32, 0.55, 4.32), deckGlow);
  mainDeckWin.position.y = 9.2;

  const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.55, 8, 4), white);
  mid.position.y = 13.8;
  mid.rotation.y = Math.PI / 4;
  const midBand = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.38, 3.2, 4), red);
  midBand.position.y = 13.5;
  midBand.rotation.y = Math.PI / 4;

  const topDeck = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.15, 1.1, 8), white);
  topDeck.position.y = 18.2;
  const topWin = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.2, 0.45, 8), deckGlow);
  topWin.position.y = 18.2;

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.85, 12, 6), red);
  spire.position.y = 24.5;
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 12, 10),
    mat(0xff2a55, { emissive: 0xff2a55, emissiveIntensity: 1.8 })
  );
  beacon.position.y = 30.8;

  g.add(lower, mainDeck, mainDeckWin, mid, midBand, topDeck, topWin, spire, beacon);
  return { group: g, beacon };
}

function makeSkyscraper(w, h, d, bodyHex, neonHex, signConfig = null) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(bodyHex, { roughness: 0.5, metalness: 0.28 }));
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const winMat = new THREE.MeshStandardMaterial({
    color: neonHex,
    emissive: neonHex,
    emissiveIntensity: 0.5,
    roughness: 0.2
  });

  const rows = Math.max(3, Math.floor(h / 2.0));
  for (let r = 0; r < rows; r++) {
    const wy = 1.6 + r * 1.95;
    if (wy > h - 1.0) break;
    const frontW = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.44, 0.08), winMat);
    frontW.position.set(0, wy, d / 2 + 0.03);
    const sideW = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, d * 0.78), winMat);
    sideW.position.set(w / 2 + 0.03, wy, 0);
    const sideW2 = sideW.clone();
    sideW2.position.x = -w / 2 - 0.03;
    g.add(frontW, sideW, sideW2);
  }

  // Rooftop AC & trim
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.35, d + 0.3), mat(0x0f172a));
  roofCap.position.y = h + 0.17;
  const ac = new THREE.Mesh(new THREE.BoxGeometry(w * 0.35, 1.1, d * 0.35), mat(0x475569));
  ac.position.set(-w * 0.18, h + 0.7, 0);
  g.add(roofCap, ac);

  if (signConfig) {
    const tex = makeSignTexture(signConfig);
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.88, 2.1),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    signBoard.position.set(0, h + 1.4, d / 2 - 0.2);
    g.add(signBoard);
  }

  return { group: g, winMat };
}

// ============================================================
// ENTERABLE BUILDING SHELL BUILDER (Walls + Sliding Glass Doors + X-Ray Cutaway!)
// ============================================================
function createEnterableBuildingShell({
  id, name, icon, cx, cz, w, d, h = 4.2,
  wallColor = 0x1e293b, trimColor = 0x38bdf8, floorTex,
  doorSide = 'west', // 'west' | 'east' | 'south'
  doorWidth = 3.6,
  signConfig,
  lightColor = 0xffffff
}) {
  const root = new THREE.Group();
  root.position.set(cx, 0, cz);

  const T = 0.42; // wall thickness
  const wallMat = mat(wallColor, { roughness: 0.48, metalness: 0.22 });
  const innerWallMat = mat(0x273248, { roughness: 0.65 });
  const trimMat = mat(trimColor, { emissive: trimColor, emissiveIntensity: 0.65, roughness: 0.25 });
  const capMat = mat(0x0f172a, { roughness: 0.4, metalness: 0.3 });

  // Raised Interior Floor Platform
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.42,
    metalness: 0.12
  });
  floorTex.repeat.set(Math.round(w / 2), Math.round(d / 2));
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), floorMat);
  floor.position.y = 0.08;
  floor.receiveShadow = true;
  root.add(floor);

  const interiorGroup = new THREE.Group();
  interiorGroup.position.y = 0.16;
  root.add(interiorGroup);

  // Wall segments & Physics AABB boxes (in world coordinates!)
  const boxObstacles = [];
  const addWallBox = (lx, lz, bw, bd, isSouthCutaway = false) => {
    boxObstacles.push({
      minX: cx + lx - bw / 2,
      maxX: cx + lx + bw / 2,
      minZ: cz + lz - bd / 2,
      maxZ: cz + lz + bd / 2
    });
    if (isSouthCutaway) {
      // Low permanent sill + upper cutaway group that lowers smoothly when player enters!
      const sill = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.42, bd), wallMat);
      sill.position.set(lx, 0.21, lz);
      sill.castShadow = true;
      sill.receiveShadow = true;
      const sillCap = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.04, 0.08, bd + 0.06), trimMat);
      sillCap.position.set(lx, 0.44, lz);
      root.add(sill, sillCap);
      return { lx, lz, bw, bd };
    }
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, h, bd), wallMat);
    mesh.position.set(lx, h / 2, lz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.06, 0.14, bd + 0.06), capMat);
    cap.position.set(lx, h + 0.05, lz);
    const neonTrim = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.08, 0.08, bd + 0.08), trimMat);
    neonTrim.position.set(lx, h - 0.12, lz);
    root.add(mesh, cap, neonTrim);
    return null;
  };

  // North back wall (always solid & visible from Top-Down camera!)
  addWallBox(0, -d / 2, w + T, T, false);
  // Decorative interior accent backboard on North wall
  const northInner = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, h - 0.3, 0.08), innerWallMat);
  northInner.position.set(0, h / 2, -d / 2 + 0.24);
  root.add(northInner);

  const southUpperGroup = new THREE.Group();
  root.add(southUpperGroup);

  const addSouthUpperVisual = (lx, lz, bw, bd) => {
    const upperH = h - 0.42;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(bw, upperH, bd), wallMat);
    wall.position.set(lx, 0.42 + upperH / 2, lz);
    wall.castShadow = true;
    // Large storefront glass window embedded in South wall
    if (bw > 2.6) {
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.68, upperH * 0.58, bd + 0.08),
        mat(0x7dd3fc, { transparent: true, opacity: 0.36, roughness: 0.08, metalness: 0.2 })
      );
      glass.position.set(lx, 0.42 + upperH * 0.48, lz);
      southUpperGroup.add(glass);
    }
    const trim = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.08, 0.1, bd + 0.08), trimMat);
    trim.position.set(lx, h - 0.1, lz);
    southUpperGroup.add(wall, trim);
  };

  // South wall (either solid cutaway or split with South doorway)
  if (doorSide === 'south') {
    const segW = (w - doorWidth) / 2;
    const sL = addWallBox(-w / 2 + segW / 2, d / 2, segW, T, true);
    const sR = addWallBox(w / 2 - segW / 2, d / 2, segW, T, true);
    addSouthUpperVisual(sL.lx, sL.lz, sL.bw, sL.bd);
    addSouthUpperVisual(sR.lx, sR.lz, sR.bw, sR.bd);
  } else {
    const sAll = addWallBox(0, d / 2, w + T, T, true);
    addSouthUpperVisual(sAll.lx, sAll.lz, sAll.bw, sAll.bd);
  }

  // West wall
  if (doorSide === 'west') {
    const segD = (d - doorWidth) / 2;
    addWallBox(-w / 2, -d / 2 + segD / 2, T, segD, false);
    addWallBox(-w / 2, d / 2 - segD / 2, T, segD, false);
  } else {
    addWallBox(-w / 2, 0, T, d, false);
  }

  // East wall
  if (doorSide === 'east') {
    const segD = (d - doorWidth) / 2;
    addWallBox(w / 2, -d / 2 + segD / 2, T, segD, false);
    addWallBox(w / 2, d / 2 - segD / 2, T, segD, false);
  } else {
    addWallBox(w / 2, 0, T, d, false);
  }

  // Automatic Sliding Glass Doors + Glowing Portal Archway + Welcome Mat!
  const doorGroup = new THREE.Group();
  let doorWorldX = cx, doorWorldZ = cz;
  if (doorSide === 'west') {
    doorGroup.position.set(-w / 2, 0, 0);
    doorGroup.rotation.y = Math.PI / 2;
    doorWorldX = cx - w / 2;
  } else if (doorSide === 'east') {
    doorGroup.position.set(w / 2, 0, 0);
    doorGroup.rotation.y = -Math.PI / 2;
    doorWorldX = cx + w / 2;
  } else {
    doorGroup.position.set(0, 0, d / 2);
    doorWorldZ = cz + d / 2;
  }

  const framePillarGeo = new THREE.BoxGeometry(0.32, 3.1, 0.56);
  const pL = new THREE.Mesh(framePillarGeo, trimMat);
  pL.position.set(-doorWidth / 2 - 0.1, 1.55, 0);
  const pR = pL.clone();
  pR.position.x = doorWidth / 2 + 0.1;
  const headerBar = new THREE.Mesh(new THREE.BoxGeometry(doorWidth + 0.6, 0.34, 0.62), trimMat);
  headerBar.position.set(0, 3.15, 0);

  const glassMat = mat(0xbae6fd, { transparent: true, opacity: 0.42, roughness: 0.08, metalness: 0.3, emissive: trimColor, emissiveIntensity: 0.18 });
  const panelW = doorWidth * 0.48;
  const doorL = new THREE.Mesh(new THREE.BoxGeometry(panelW, 2.85, 0.1), glassMat);
  doorL.position.set(-panelW / 2, 1.45, 0);
  const doorR = new THREE.Mesh(new THREE.BoxGeometry(panelW, 2.85, 0.1), glassMat);
  doorR.position.set(panelW / 2, 1.45, 0);

  // Glowing Entrance Welcome Mat
  const welcomeMat = new THREE.Mesh(
    new THREE.BoxGeometry(doorWidth * 0.86, 0.05, 1.7),
    mat(trimColor, { emissive: trimColor, emissiveIntensity: 0.45, roughness: 0.7 })
  );
  welcomeMat.position.set(0, 0.17, 0.25);

  doorGroup.add(pL, pR, headerBar, doorL, doorR, welcomeMat);
  root.add(doorGroup);

  // Floating 3D Entrance Label Sprite (bobs above door when outside!)
  const labelSprite = makeFloatingLabel(`${icon} ${name}`, trimColor);
  labelSprite.position.set(doorWorldX - cx, 4.5, doorWorldZ - cz + (doorSide === 'south' ? 0.8 : 0));
  root.add(labelSprite);

  // ROOF GROUP (Smoothly lifts & hides when player steps inside!)
  const roofGroup = new THREE.Group();
  const roofSlab = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.85, 0.45, d + 0.85),
    mat(wallColor, { roughness: 0.55, metalness: 0.25 })
  );
  roofSlab.position.y = h + 0.24;
  roofSlab.castShadow = true;
  roofSlab.receiveShadow = true;

  const roofRim = new THREE.Mesh(
    new THREE.BoxGeometry(w + 1.05, 0.18, d + 1.05),
    trimMat
  );
  roofRim.position.y = h + 0.48;

  // Skylight architectural detail on roof
  const skylight = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.46, 0.28, d * 0.42),
    mat(0x38bdf8, { emissive: trimColor, emissiveIntensity: 0.45, roughness: 0.15 })
  );
  skylight.position.y = h + 0.55;

  // Rooftop HVAC units
  const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 1.4), mat(0x64748b, { metalness: 0.4 }));
  hvac.position.set(-w * 0.3, h + 0.9, -d * 0.26);
  roofGroup.add(roofSlab, roofRim, skylight, hvac);

  // Big Neon Billboard Sign on Roof facing the camera (+Z) or avenue!
  if (signConfig) {
    const tex = makeSignTexture(signConfig);
    const boardW = Math.min(w * 0.88, 9.6);
    const boardH = boardW * (160 / 512);
    const signBack = new THREE.Mesh(new THREE.BoxGeometry(boardW + 0.25, boardH + 0.25, 0.28), mat(0x0f172a));
    signBack.position.set(0, h + 0.5 + boardH / 2, d / 2 - 0.55);
    const signFace = new THREE.Mesh(
      new THREE.PlaneGeometry(boardW, boardH),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    signFace.position.set(0, h + 0.5 + boardH / 2, d / 2 - 0.39);
    roofGroup.add(signBack, signFace);
  }

  root.add(roofGroup);

  const buildingRecord = {
    id,
    name,
    icon,
    cx,
    cz,
    lightColor,
    bounds: {
      minX: cx - w / 2 - 0.35,
      maxX: cx + w / 2 + 0.35,
      minZ: cz - d / 2 - 0.35,
      maxZ: cz + d / 2 + 0.35
    },
    doorX: doorWorldX,
    doorZ: doorWorldZ,
    panelW,
    doorL,
    doorR,
    doorOpen: 0,
    cutaway: 0,
    roofGroup,
    southUpperGroup,
    labelSprite,
    animHooks: []
  };

  return { root, interiorGroup, boxObstacles, buildingRecord };
}

// ============================================================
// MAIN TOKYO METROPOLIS HUB BUILDER
// ============================================================
export function buildTokyoMetropolis() {
  const group = new THREE.Group();
  const obstacles = [];
  const boxObstacles = [];
  const stations = [];
  const buildings = [];
  const lampLights = [];
  const winMats = [];
  const animCallbacks = [];

  // 1. CITY PAVEMENT & GRAND BOULEVARDS
  const sidewalkTex = makeCheckeredFloorTexture('#64748b', '#58677a', 32, 32);
  sidewalkTex.repeat.set(14, 14);
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(TOKYO_HALF * 2 + 12, 0.6, TOKYO_HALF * 2 + 12),
    new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.85 })
  );
  ground.position.y = -0.3;
  ground.receiveShadow = true;
  group.add(ground);

  // Asphalt Cross Avenues (North-South x=[-3.4..3.4], East-West z=[3.2..8.6])
  const roadMat = mat(0x1e2430, { roughness: 0.92 });
  const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(6.8, TOKYO_HALF * 2 + 8), roadMat);
  roadNS.rotation.x = -Math.PI / 2;
  roadNS.position.y = 0.015;
  roadNS.receiveShadow = true;
  const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(TOKYO_HALF * 2 + 8, 5.6), roadMat);
  roadEW.rotation.x = -Math.PI / 2;
  roadEW.position.set(0, 0.016, 6.0);
  roadEW.receiveShadow = true;
  group.add(roadNS, roadEW);

  // Dashed lane lines & Yellow Tactile Blind-Guide Strips
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const yellowMat = mat(0xfacc15, { roughness: 0.7 });
  for (let z = -26; z <= 26; z += 3.2) {
    if (Math.abs(z - 6.0) < 6.8) continue;
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 1.5), lineMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.025, z);
    group.add(dash);
  }
  for (let x = -26; x <= 26; x += 3.2) {
    if (Math.abs(x) < 6.8) continue;
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.18), lineMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.025, 6.0);
    group.add(dash);
  }

  // Shibuya Scramble Zebra Crosswalks around Central Plaza
  const addCrosswalk = (cx, cz, vertical = false) => {
    for (let i = -2; i <= 2; i++) {
      const st = new THREE.Mesh(
        new THREE.PlaneGeometry(vertical ? 2.1 : 0.52, vertical ? 0.52 : 2.1),
        lineMat
      );
      st.rotation.x = -Math.PI / 2;
      st.position.set(cx + (vertical ? 0 : i * 1.05), 0.026, cz + (vertical ? i * 0.95 : 0));
      group.add(st);
    }
    // Yellow tactile strip at ends
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(vertical ? 0.35 : 5.2, 0.03, vertical ? 4.6 : 0.35), yellowMat);
    t1.position.set(cx + (vertical ? -1.4 : 0), 0.02, cz + (vertical ? 0 : -1.4));
    const t2 = t1.clone();
    t2.position.set(cx + (vertical ? 1.4 : 0), 0.02, cz + (vertical ? 0 : 1.4));
    group.add(t1, t2);
  };
  addCrosswalk(0, -0.8, false);
  addCrosswalk(0, 11.4, false);
  addCrosswalk(-6.6, 6.0, true);
  addCrosswalk(6.6, 6.0, true);

  // 2. CENTRAL RIDER FOUNTAIN PLAZA (at 0, 5.5)
  const plazaDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(5.6, 5.7, 0.08, 32),
    mat(0x475569, { roughness: 0.7 })
  );
  plazaDisc.position.set(0, 0.04, 5.6);
  plazaDisc.receiveShadow = true;
  const plazaRing = new THREE.Mesh(
    new THREE.RingGeometry(4.9, 5.35, 32),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
  );
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.set(0, 0.085, 5.6);
  group.add(plazaDisc, plazaRing);

  const fountain = makePlazaFountain();
  fountain.group.position.set(0, 0.05, 5.6);
  group.add(fountain.group);
  obstacles.push({ x: 0, z: 5.6, r: 2.45 });
  animCallbacks.push((t, dt) => {
    fountain.crest.rotation.y += dt * 1.3;
    fountain.halo.rotation.x = Math.sin(t * 2) * 0.4;
    fountain.halo.rotation.y += dt * 1.8;
    fountain.ripple.scale.setScalar(0.92 + Math.sin(t * 4) * 0.08);
  });

  // Glowing LED Guidance Walkways from Avenue to Summon & Lab doors!
  const makeLedPath = (x1, x2, z, col) => {
    const len = Math.abs(x2 - x1);
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(len, 2.2),
      mat(0x1e293b, { roughness: 0.5 })
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.set((x1 + x2) / 2, 0.025, z);
    group.add(strip);
    for (let i = 0; i < 3; i++) {
      const bar = new THREE.Mesh(
        new THREE.PlaneGeometry(0.35, 1.6),
        new THREE.MeshBasicMaterial({ color: col })
      );
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(x1 + ((i + 0.5) / 3) * (x2 - x1), 0.032, z);
      group.add(bar);
    }
  };
  makeLedPath(3.5, 8.8, -2.2, 0x38bdf8);   // Path East -> Summon Center
  makeLedPath(-3.5, -8.8, -2.2, 0xf59e0b); // Path West -> Craft Workshop

  // ============================================================
  // 3. FIVE ENTERABLE TOKYO BUILDINGS WITH FULL 3D INTERIORS!
  // ============================================================

  // --- BUILDING A: 🎰 RIDER CAPSULE SUMMON CENTER (East-North: cx=15, cz=-2.2) ---
  {
    const b = createEnterableBuildingShell({
      id: 'summon_hall',
      name: 'อาคาร Summon กาชาอีเว้น',
      icon: '🎰',
      cx: 15.0,
      cz: -2.2,
      w: 12.0,
      d: 10.4,
      h: 4.3,
      wallColor: 0x172038,
      trimColor: 0x38bdf8,
      floorTex: makeCheckeredFloorTexture('#17153b', '#231f54', 12, 12),
      doorSide: 'west',
      doorWidth: 3.6,
      lightColor: 0x7dd3fc,
      signConfig: {
        title: '★ SUMMON GACHA ★',
        sub: 'ガチャ召喚 • อัญเชิญไรเดอร์ลิมิเต็ด',
        bg: '#0c1229',
        border: '#38bdf8',
        titleCol: '#fde047',
        subCol: '#7dd3fc'
      }
    });

    // Rooftop Rotating Giant Hologram Gacha Capsule!
    const roofHolo = new THREE.Group();
    roofHolo.position.set(-2.6, 5.9, -1.2);
    const capBottom = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      mat(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.5, roughness: 0.2 })
    );
    const capTop = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      mat(0x38bdf8, { transparent: true, opacity: 0.68, emissive: 0x0284c7, emissiveIntensity: 0.6 })
    );
    const capStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), mat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.4 }));
    const capRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.06, 8, 28), mat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 1.2 }));
    roofHolo.add(capBottom, capTop, capStar, capRing);
    b.buildingRecord.roofGroup.add(roofHolo);
    b.buildingRecord.animHooks.push((t, dt) => {
      roofHolo.rotation.y += dt * 1.4;
      capRing.rotation.x = Math.sin(t * 2.2) * 0.6;
    });

    // INTERIOR 1: Grand Holographic Summon Altar in Center!
    const altar = new THREE.Group();
    altar.position.set(0.4, 0, 0);
    const stage1 = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.45, 0.18, 8), mat(0x1e1b4b, { metalness: 0.5, roughness: 0.3 }));
    stage1.position.y = 0.09;
    const stage2 = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.75, 0.28, 8), mat(0x312e81, { metalness: 0.5 }));
    stage2.position.y = 0.22;
    const holoRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.06, 8, 32), mat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 1.3 }));
    holoRing1.rotation.x = Math.PI / 2;
    holoRing1.position.y = 0.38;
    const holoRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 8, 28), mat(0xfbbf24, { emissive: 0xfbbf24, emissiveIntensity: 1.3 }));
    holoRing2.rotation.x = Math.PI / 2;
    holoRing2.position.y = 0.52;
    const summonCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.62, 0),
      mat(0x67e8f9, { emissive: 0x22d3ee, emissiveIntensity: 1.35, roughness: 0.1, metalness: 0.4 })
    );
    summonCrystal.position.y = 1.45;
    // 4 Corner Crystal Pylons around Altar
    [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]].forEach(([px, pz]) => {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.35, 6), mat(0x0f172a, { metalness: 0.6 }));
      pylon.position.set(px, 0.68, pz);
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), mat(0xfbbf24, { emissive: 0xfbbf24, emissiveIntensity: 1.1 }));
      tip.position.set(px, 1.48, pz);
      altar.add(pylon, tip);
    });
    altar.add(stage1, stage2, holoRing1, holoRing2, summonCrystal);
    b.interiorGroup.add(altar);

    // INTERIOR 2: User's Real 3D Gachapon Capsule Machines + Card Battle Arcade + Movie Poster Board!
    const gachaPlaceholder = new THREE.Group();
    const gachaCols = [0xef4444, 0x0ea5e9, 0xf59e0b, 0xa855f7, 0x10b981];
    for (let i = 0; i < 5; i++) {
      const gm = makeGachaponUnit(gachaCols[i]);
      gm.position.set(-3.9 + i * 1.1, 0, -4.25);
      gachaPlaceholder.add(gm);
    }
    b.interiorGroup.add(gachaPlaceholder);
    placeFBX(b.interiorGroup, 'Capsule_Machines.fbx', {
      x: -2.4, y: 0, z: -4.15, rotY: Math.PI, targetHeight: 1.95, placeholder: gachaPlaceholder
    });
    placeFBX(b.interiorGroup, 'Card_Battle_Arcade.fbx', {
      x: 1.4, y: 0, z: -4.15, rotY: Math.PI, targetHeight: 2.15
    });
    placeFBX(b.interiorGroup, 'Movie_Poster_Board.fbx', {
      x: -4.5, y: 0, z: -2.6, rotY: -Math.PI * 0.65, targetHeight: 2.05
    });
    b.boxObstacles.push({ minX: 15.0 - 4.4, maxX: 15.0 + 2.2, minZ: -2.2 - 4.7, maxZ: -2.2 - 3.6 });

    // INTERIOR 3: Wall Banner Poster behind Gacha Row
    const bannerTex = makeSignTexture({
      title: 'SSR RATE UP • PITY 30',
      sub: 'GOLDEN OVERLORD • CRIMSON ECLIPSE • CYBER ZERO',
      bg: '#1e1b4b',
      border: '#fbbf24',
      titleCol: '#fde047',
      subCol: '#ffffff'
    });
    const wallPoster = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.85), new THREE.MeshBasicMaterial({ map: bannerTex }));
    wallPoster.position.set(-0.6, 2.85, -4.85);
    b.interiorGroup.add(wallPoster);

    // INTERIOR 4: 3 Illuminated SSR Limited Rider Glass Display Cases along East Wall!
    const eventIds = ['overlord', 'eclipse', 'cyber'];
    const showcaseRiders = [];
    eventIds.forEach((id, idx) => {
      const drv = DRIVERS.find(d => d.id === id) || DRIVERS[0];
      const caseG = new THREE.Group();
      caseG.position.set(4.55, 0, -2.9 + idx * 2.85);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.42, 16), mat(0x0f172a, { metalness: 0.6 }));
      ped.position.y = 0.21;
      const pedRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.04, 8, 24), mat(drv.c.eye, { emissive: drv.c.eye, emissiveIntensity: 1.1 }));
      pedRing.rotation.x = Math.PI / 2;
      pedRing.position.y = 0.43;

      const miniRider = createChibiRider(drv);
      miniRider.root.scale.setScalar(0.68);
      miniRider.root.position.y = 0.43;
      miniRider.root.rotation.y = -Math.PI / 2;

      const glassBox = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 1.95, 1.45),
        mat(0xe0f2fe, { transparent: true, opacity: 0.2, roughness: 0.05 })
      );
      glassBox.position.y = 1.4;
      caseG.add(ped, pedRing, miniRider.root, glassBox);
      b.interiorGroup.add(caseG);
      showcaseRiders.push(miniRider.root);
    });
    b.boxObstacles.push({ minX: 15.0 + 3.7, maxX: 15.0 + 5.5, minZ: -2.2 - 4.2, maxZ: -2.2 + 4.2 });

    // INTERIOR 5: Summon Reception Desk & Cute Attendant Chibi NPC (South-West corner)
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 1.0), mat(0x0284c7, { roughness: 0.35 }));
    desk.position.set(-3.2, 0.48, 3.2);
    desk.castShadow = true;
    const npc = makeChibiNPC({ shirt: 0xec4899, hair: 0xfbbf24, hat: 0x38bdf8 });
    npc.position.set(-3.2, 0, 4.0);
    npc.rotation.y = Math.PI;
    b.interiorGroup.add(desk, npc);
    b.boxObstacles.push({ minX: 15.0 - 4.5, maxX: 15.0 - 1.9, minZ: -2.2 + 2.6, maxZ: -2.2 + 4.4 });

    // Interactive Summon Station inside building!
    stations.push({
      id: 'gacha',
      label: 'เปิดแท่นอัญเชิญ Summon กาชาอีเว้น!',
      icon: '🎰',
      x: 15.4,
      z: -2.2,
      r: 2.75,
      tab: 'gacha',
      mesh: { glowRing: holoRing1, prop: summonCrystal }
    });
    b.buildingRecord.animHooks.push((t, dt) => {
      summonCrystal.position.y = 1.45 + Math.sin(t * 3.2) * 0.16;
      holoRing2.rotation.z -= dt * 1.6;
      showcaseRiders.forEach((sr, idx) => { sr.rotation.y = -Math.PI / 2 + Math.sin(t * 1.2 + idx) * 0.35; });
    });

    group.add(b.root);
    boxObstacles.push(...b.boxObstacles);
    buildings.push(b.buildingRecord);
  }

  // --- BUILDING B: 🛠️ TACHIBANA RIDER LAB & WORKSHOP (West-North: cx=-15, cz=-2.2) ---
  {
    const b = createEnterableBuildingShell({
      id: 'rider_lab',
      name: 'โรงช่าง & ศูนย์วิจัยเข็มขัด',
      icon: '🛠️',
      cx: -15.0,
      cz: -2.2,
      w: 12.0,
      d: 10.4,
      h: 4.3,
      wallColor: 0x262930,
      trimColor: 0xf59e0b,
      floorTex: makeCheckeredFloorTexture('#272b33', '#323842', 10, 10),
      doorSide: 'east',
      doorWidth: 3.6,
      lightColor: 0xfde68a,
      signConfig: {
        title: '🛠️ RIDER CRAFT LAB',
        sub: 'ライダー工房 • คราฟต์ไอเทม & เข็มขัด',
        bg: '#1c1917',
        border: '#f59e0b',
        titleCol: '#fef08a',
        subCol: '#fdba74'
      }
    });

    // Parked 3D Rider Motorcycle right outside Workshop!
    const bike = makeRiderMotorcycle();
    bike.position.set(-7.1, 0, 1.35);
    bike.rotation.y = Math.PI * 0.22;
    group.add(bike);
    obstacles.push({ x: -7.1, z: 1.35, r: 1.35 });

    // INTERIOR 1: Central Henshin Forge & Floating 3D Belt Blueprint Hologram
    const forge = new THREE.Group();
    forge.position.set(-0.4, 0, 0);
    const anvilBase = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.95, 0.24, 8), mat(0x374151, { metalness: 0.6 }));
    anvilBase.position.y = 0.12;
    const forgeTable = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.78, 8), mat(0x1f2937, { metalness: 0.7 }));
    forgeTable.position.y = 0.48;
    const forgeRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.06, 8, 28), mat(0xf59e0b, { emissive: 0xf59e0b, emissiveIntensity: 1.2 }));
    forgeRing.rotation.x = Math.PI / 2;
    forgeRing.position.y = 0.28;

    // Holographic Floating Driver Belt
    const holoBelt = new THREE.Group();
    holoBelt.position.y = 1.48;
    const hbBand = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.11, 10, 20), mat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 0.9, transparent: true, opacity: 0.85 }));
    hbBand.rotation.x = Math.PI / 2;
    const hbCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mat(0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 1.4 }));
    hbCore.position.z = 0.48;
    holoBelt.add(hbBand, hbCore);
    forge.add(anvilBase, forgeTable, forgeRing, holoBelt);
    b.interiorGroup.add(forge);

    // INTERIOR 2: Bio-Core Cryo Synthesis Tubes along North Wall
    [-3.6, -1.6].forEach((tx, idx) => {
      const tubeG = new THREE.Group();
      tubeG.position.set(tx, 0, -4.1);
      const capB = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.3, 16), mat(0x334155, { metalness: 0.6 }));
      capB.position.y = 0.15;
      const capT = capB.clone();
      capT.position.y = 2.65;
      const col = idx === 0 ? 0x22c55e : 0x38bdf8;
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.58, 0.58, 2.25, 16),
        mat(col, { transparent: true, opacity: 0.42, emissive: col, emissiveIntensity: 0.65, roughness: 0.1 })
      );
      glass.position.y = 1.4;
      const coreSpecimen = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), mat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.1 }));
      coreSpecimen.position.y = 1.4;
      tubeG.add(capB, capT, glass, coreSpecimen);
      b.interiorGroup.add(tubeG);
      b.buildingRecord.animHooks.push(t => { coreSpecimen.position.y = 1.4 + Math.sin(t * 2.5 + idx) * 0.28; });
    });

    // Diagnostics Computer Desk + Chief Tachibana NPC (North-East)
    const compDesk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.88, 0.95), mat(0x475569));
    compDesk.position.set(2.2, 0.44, -4.15);
    [-0.9, 0, 0.9].forEach(mx => {
      const mon = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.56, 0.08), mat(0x0ea5e9, { emissive: 0x0284c7, emissiveIntensity: 0.85 }));
      mon.position.set(2.2 + mx, 1.24, -4.3);
      b.interiorGroup.add(mon);
    });
    const chief = makeChibiNPC({ shirt: 0xd97706, hair: 0xe2e8f0, hat: 0xf59e0b });
    chief.position.set(2.2, 0, -3.1);
    b.interiorGroup.add(compDesk, chief);
    b.boxObstacles.push({ minX: -15.0 - 4.6, maxX: -15.0 + 4.2, minZ: -2.2 - 4.8, maxZ: -2.2 - 3.3 });

    // INTERIOR 3: Weapon & Driver Rack along West Wall
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.4, 6.2), mat(0x1e293b, { metalness: 0.5 }));
    rack.position.set(-5.1, 1.2, 0);
    b.interiorGroup.add(rack);
    [0xff595e, 0x38bdf8, 0xfb923c, 0xfde047].forEach((bc, i) => {
      const sword = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.35, 0.16), mat(bc, { emissive: bc, emissiveIntensity: 0.95 }));
      sword.position.set(-4.66, 1.35, -2.1 + i * 1.4);
      sword.rotation.x = 0.2;
      b.interiorGroup.add(sword);
    });
    b.boxObstacles.push({ minX: -15.0 - 5.6, maxX: -15.0 - 4.4, minZ: -2.2 - 3.4, maxZ: -2.2 + 3.4 });

    stations.push({
      id: 'craft',
      label: 'เปิดโต๊ะคราฟต์ไอเทม & สร้างเข็มขัด',
      icon: '🛠️',
      x: -15.4,
      z: -2.2,
      r: 2.75,
      tab: 'craft',
      mesh: { glowRing: forgeRing, prop: holoBelt }
    });

    group.add(b.root);
    boxObstacles.push(...b.boxObstacles);
    buildings.push(b.buildingRecord);
  }

  // --- BUILDING C: 🚇 TOKYO METRO WARP TERMINAL (North Center: cx=0, cz=-16.6) ---
  {
    const b = createEnterableBuildingShell({
      id: 'warp_station',
      name: 'สถานีรถไฟวาร์ปโตเกียว (เลือกด่าน)',
      icon: '🚇',
      cx: 0,
      cz: -16.6,
      w: 14.6,
      d: 9.2,
      h: 4.5,
      wallColor: 0x1e293b,
      trimColor: 0xa855f7,
      floorTex: makeCheckeredFloorTexture('#cbd5e1', '#94a3b8', 14, 10),
      doorSide: 'south',
      doorWidth: 4.4,
      lightColor: 0xe9d5ff,
      signConfig: {
        title: '🚇 TOKYO WARP STATION',
        sub: '東京ゲート駅 • สถานีเลือกด่านออกรบ',
        bg: '#181030',
        border: '#a855f7',
        titleCol: '#f3e8ff',
        subCol: '#38bdf8'
      }
    });

    // Yellow tactile guidance path leading into station platform
    const guide = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 5.4), yellowMat);
    guide.position.set(0, 0.02, 1.8);
    b.interiorGroup.add(guide);

    // Ticket Gates flanking entrance inside
    [-3.1, 3.1].forEach(gx => {
      const gate1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.0, 1.35), mat(0x334155, { metalness: 0.6 }));
      gate1.position.set(gx, 0.5, 2.2);
      const arrow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.06), mat(0x10b981, { emissive: 0x10b981, emissiveIntensity: 1.2 }));
      arrow.position.set(gx, 0.85, 2.89);
      b.interiorGroup.add(gate1, arrow);
    });

    // Centerpiece Hyper-Warp Chrono Portal Arch!
    const portalG = new THREE.Group();
    portalG.position.set(0, 0, -1.2);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.55, 0.22, 24), mat(0x2e1065, { metalness: 0.5 }));
    pad.position.y = 0.11;
    const pRing = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.07, 8, 32), mat(0xa855f7, { emissive: 0xa855f7, emissiveIntensity: 1.3 }));
    pRing.rotation.x = Math.PI / 2;
    pRing.position.y = 0.25;
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.2, 12, 28, Math.PI),
      mat(0xc084fc, { emissive: 0x9333ea, emissiveIntensity: 1.0, metalness: 0.5 })
    );
    arch.position.y = 1.45;
    const vortex = new THREE.Mesh(
      new THREE.CircleGeometry(1.58, 24),
      mat(0x38bdf8, { emissive: 0x6366f1, emissiveIntensity: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    vortex.position.set(0, 1.45, 0);
    const floatingOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), mat(0x67e8f9, { emissive: 0x38bdf8, emissiveIntensity: 1.4 }));
    floatingOrb.position.set(0, 1.5, 0.2);
    portalG.add(pad, pRing, arch, vortex, floatingOrb);
    b.interiorGroup.add(portalG);

    // Departure LED Board on North Wall + Station Officer NPC
    const depTex = makeSignTexture({
      title: 'DEPARTURES • ขบวนวาร์ปด่วน',
      sub: '01 SHIBUYA  •  02 TOKYO BAY  •  03 BRIDGE  •  04 TOWER',
      bg: '#090d16',
      border: '#38bdf8',
      titleCol: '#4ade80',
      subCol: '#fde047'
    });
    const depBoard = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.75), new THREE.MeshBasicMaterial({ map: depTex }));
    depBoard.position.set(0, 2.8, -4.28);
    const officer = makeChibiNPC({ shirt: 0x1e3a8a, hair: 0x0f172a, hat: 0x1d4ed8 });
    officer.position.set(-4.6, 0, -2.4);
    b.interiorGroup.add(depBoard, officer);

    // Waiting benches & Ticket machines
    [-5.4, 5.4].forEach(bx => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 2.6), mat(0x92400e));
      bench.position.set(bx, 0.25, 0.4);
      b.interiorGroup.add(bench);
    });

    stations.push({
      id: 'warp',
      label: 'เปิดแผนที่เลือกด่าน & วาร์ปออกรบ!',
      icon: '🌀',
      x: 0,
      z: -17.6,
      r: 3.1,
      action: 'stageModal',
      mesh: { glowRing: pRing, prop: floatingOrb }
    });

    group.add(b.root);
    boxObstacles.push(...b.boxObstacles);
    buildings.push(b.buildingRecord);
  }

  // --- BUILDING D: ☕ RIDER CAFÉ & MED-LOUNGE (South-West: cx=-14.5, cz=16.5) ---
  {
    const b = createEnterableBuildingShell({
      id: 'rider_cafe',
      name: 'คาเฟ่ไรเดอร์ & จุดฮีล/ภารกิจ',
      icon: '☕',
      cx: -14.5,
      cz: 16.5,
      w: 11.0,
      d: 9.2,
      h: 4.0,
      wallColor: 0x3f2e26,
      trimColor: 0x10b981,
      floorTex: makeCheckeredFloorTexture('#78350f', '#92400e', 10, 10),
      doorSide: 'east',
      doorWidth: 3.4,
      lightColor: 0xfef3c7,
      signConfig: {
        title: '☕ RIDER CAFÉ & HEAL',
        sub: 'カフェ • พักฟื้น HP/SP & รับภารกิจฟรี',
        bg: '#1c1917',
        border: '#10b981',
        titleCol: '#fef3c7',
        subCol: '#6ee7b7'
      }
    });

    // Outdoor Bistro Patio Table with Red Parasol!
    const patio = new THREE.Group();
    patio.position.set(-7.1, 0, 13.0);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 8), mat(0xe2e8f0));
    pole.position.y = 1.25;
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 16), mat(0xf8fafc));
    tbl.position.y = 0.78;
    const umbrella = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.65, 12), mat(0xe11d48));
    umbrella.position.y = 2.45;
    umbrella.castShadow = true;
    patio.add(pole, tbl, umbrella);
    group.add(patio);
    obstacles.push({ x: -7.1, z: 13.0, r: 1.15 });

    // INTERIOR 1: Espresso Bar Counter & Pastry Glass Showcase + Barista NPC
    const counter = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.0, 1.05), mat(0x451a03));
    counter.position.set(-1.4, 0.5, -2.55);
    counter.castShadow = true;
    const pastryGlass = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.62, 0.85),
      mat(0xfef08a, { transparent: true, opacity: 0.5, emissive: 0xfde047, emissiveIntensity: 0.35 })
    );
    pastryGlass.position.set(0.3, 1.3, -2.55);
    const espresso = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 0.6), mat(0xcbd5e1, { metalness: 0.8, roughness: 0.2 }));
    espresso.position.set(-2.6, 1.32, -2.55);
    const barista = makeChibiNPC({ shirt: 0x059669, hair: 0x451a03, hat: 0x10b981 });
    barista.position.set(-1.4, 0, -3.65);
    b.interiorGroup.add(counter, pastryGlass, espresso, barista);
    b.boxObstacles.push({ minX: -14.5 - 4.5, maxX: -14.5 + 1.7, minZ: 16.5 - 4.3, maxZ: 16.5 - 1.9 });

    // User's Real 3D Rider Café Furniture Set & Flower Pots!
    const cafeFallback = new THREE.Group();
    [[-3.2, 0.6], [-3.2, 2.8]].forEach(([tx, tz]) => {
      const ct = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.74, 14), mat(0xd97706));
      ct.position.set(tx, 0.37, tz);
      cafeFallback.add(ct);
    });
    b.interiorGroup.add(cafeFallback);
    placeFBX(b.interiorGroup, 'Rider_Cafe_Set.fbx', {
      x: -2.8, y: 0, z: 1.6, rotY: Math.PI / 2, targetHeight: 1.25, placeholder: cafeFallback
    });
    placeFBX(b.interiorGroup, 'Pot_Flower.fbx', {
      x: 3.8, y: 0, z: -3.2, rotY: 0, targetHeight: 1.05
    });

    // INTERIOR 2: Emerald Nano-Recovery Lounge Pad!
    const healPad = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, 0.14, 24), mat(0x064e3b));
    healPad.position.set(2.3, 0.07, -1.2);
    const healRing = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.06, 8, 28), mat(0x10b981, { emissive: 0x10b981, emissiveIntensity: 1.3 }));
    healRing.rotation.x = Math.PI / 2;
    healRing.position.set(2.3, 0.2, -1.2);
    const healGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), mat(0x34d399, { emissive: 0x10b981, emissiveIntensity: 1.3 }));
    healGem.position.set(2.3, 1.15, -1.2);
    b.interiorGroup.add(healPad, healRing, healGem);

    stations.push({
      id: 'heal',
      label: 'พักฟื้น HP & SP เต็ม 100%',
      icon: '💚',
      x: -14.5 + 2.3,
      z: 16.5 - 1.2,
      r: 2.2,
      action: 'heal',
      mesh: { glowRing: healRing, prop: healGem }
    });

    // Mission Board Orb on Counter
    const missionRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 8, 20), mat(0xfbbf24, { emissive: 0xfbbf24, emissiveIntensity: 1.1 }));
    missionRing.rotation.x = Math.PI / 2;
    missionRing.position.set(-1.4, 1.05, -2.55);
    const missionStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), mat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 1.2 }));
    missionStar.position.set(-1.4, 1.35, -2.55);
    b.interiorGroup.add(missionRing, missionStar);

    stations.push({
      id: 'missions',
      label: 'คุยกับบาริสต้า (ภารกิจสายฟรี & โบนัสรายวัน)',
      icon: '🎯',
      x: -14.5 - 1.4,
      z: 16.5 - 1.2,
      r: 2.2,
      tab: 'missions',
      mesh: { glowRing: missionRing, prop: missionStar }
    });

    group.add(b.root);
    boxObstacles.push(...b.boxObstacles);
    buildings.push(b.buildingRecord);
  }

  // --- BUILDING E: 🏆 HALL OF RIDERS & HENSHIN SHOWROOM (South-East: cx=14.5, cz=16.5) ---
  {
    const b = createEnterableBuildingShell({
      id: 'rider_hall',
      name: 'หอเกียรติยศไรเดอร์ & ตู้แปลงร่าง',
      icon: '🏆',
      cx: 14.5,
      cz: 16.5,
      w: 11.0,
      d: 9.2,
      h: 4.0,
      wallColor: 0x241726,
      trimColor: 0xe11d48,
      floorTex: makeCheckeredFloorTexture('#1f1629', '#2e1d3a', 10, 10),
      doorSide: 'west',
      doorWidth: 3.4,
      lightColor: 0xfda4af,
      signConfig: {
        title: '🏆 HALL OF RIDERS',
        sub: 'ライダー殿堂 • ตู้เปลี่ยนเข็มขัด & อัปสเตตัส',
        bg: '#1f0a14',
        border: '#e11d48',
        titleCol: '#fde047',
        subCol: '#fda4af'
      }
    });

    // 5 Main-Line 3D Chibi Rider Suit Statues along North Gallery!
    const mainDrivers = DRIVERS.filter(d => d.source === 'craft');
    mainDrivers.forEach((drv, i) => {
      const px = -3.8 + i * 1.9;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.36, 14), mat(0x111827, { metalness: 0.6 }));
      ped.position.set(px, 0.18, -3.35);
      const spot = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.035, 8, 20), mat(drv.c.armor, { emissive: drv.c.eye, emissiveIntensity: 0.95 }));
      spot.rotation.x = Math.PI / 2;
      spot.position.set(px, 0.37, -3.35);
      const statue = createChibiRider(drv);
      statue.root.scale.setScalar(0.62);
      statue.root.position.set(px, 0.37, -3.35);
      b.interiorGroup.add(ped, spot, statue.root);
    });
    b.boxObstacles.push({ minX: 14.5 - 4.7, maxX: 14.5 + 4.7, minZ: 16.5 - 4.3, maxZ: 16.5 - 2.5 });

    // Central Henshin Chamber Pod + Stat Upgrade Console
    const podPad = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.85, 0.16, 24), mat(0x881337, { metalness: 0.5 }));
    podPad.position.set(-0.5, 0.08, 0.7);
    const podRing = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.06, 8, 28), mat(0xe11d48, { emissive: 0xf43f5e, emissiveIntensity: 1.3 }));
    podRing.rotation.x = Math.PI / 2;
    podRing.position.set(-0.5, 0.2, 0.7);
    const podCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), mat(0xfbbf24, { emissive: 0xfbbf24, emissiveIntensity: 1.3 }));
    podCore.position.set(-0.5, 1.25, 0.7);
    b.interiorGroup.add(podPad, podRing, podCore);

    // Stat Upgrade Training Terminal (East side inside Hall)
    const statTerm = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.16, 18), mat(0x1e3a8a));
    statTerm.position.set(3.2, 0.08, 1.2);
    const statRing = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 8, 22), mat(0xfbbf24, { emissive: 0xfbbf24, emissiveIntensity: 1.2 }));
    statRing.rotation.x = Math.PI / 2;
    statRing.position.set(3.2, 0.2, 1.2);
    const statOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), mat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 1.2 }));
    statOrb.position.set(3.2, 1.1, 1.2);
    b.interiorGroup.add(statTerm, statRing, statOrb);

    stations.push({
      id: 'drivers',
      label: 'เปิดคอลเลกชันเข็มขัด & แปลงร่าง!',
      icon: '🎛️',
      x: 14.5 - 0.5,
      z: 16.5 + 0.7,
      r: 2.35,
      tab: 'drivers',
      mesh: { glowRing: podRing, prop: podCore }
    });
    stations.push({
      id: 'stats',
      label: 'เครื่องฝึกฝน & อัปสเตตัสไรเดอร์',
      icon: '⬆️',
      x: 14.5 + 3.2,
      z: 16.5 + 1.2,
      r: 1.9,
      tab: 'stats',
      mesh: { glowRing: statRing, prop: statOrb }
    });

    group.add(b.root);
    boxObstacles.push(...b.boxObstacles);
    buildings.push(b.buildingRecord);
  }

  // ============================================================
  // 4. USER'S REAL 3D STREET PROPS, VENDING MACHINES, LAMPS & TREES!
  // ============================================================
  // Real 3D Japanese Street Drink Machines & Phone Booth
  [
    [7.8, 10.6, Math.PI],
    [-8.2, -8.5, Math.PI],
    [8.2, -8.5, Math.PI]
  ].forEach(([vx, vz, rot]) => {
    const fallback = makeVendingMachine(0xdc2626);
    fallback.position.set(vx, 0, vz);
    group.add(fallback);
    placeFBX(group, 'Street_Drink_Machine.fbx', {
      x: vx, y: 0, z: vz, rotY: rot, targetHeight: 2.25, placeholder: fallback
    });
    obstacles.push({ x: vx, z: vz, r: 0.85 });
  });

  // Real 3D Tokyo Phone Booth near Plaza South-East
  placeFBX(group, 'Phone_Booth.fbx', { x: 7.4, y: 0, z: 12.6, rotY: Math.PI / 2, targetHeight: 2.65 });
  obstacles.push({ x: 7.4, z: 12.6, r: 0.85 });

  // Real 3D Tokyo Guardrail Fences & Chain Bollards lining main avenues
  [
    [-3.7, -6.2, Math.PI / 2], [3.7, -6.2, -Math.PI / 2],
    [-3.7, 15.2, Math.PI / 2], [3.7, 15.2, -Math.PI / 2]
  ].forEach(([fx, fz, rot]) => {
    placeFBX(group, 'Road_Fence_Straight.fbx', { x: fx, y: 0, z: fz, rotY: rot, targetHeight: 0.95 });
  });
  [[-4.2, 2.5], [4.2, 2.5], [-4.2, 8.9], [4.2, 8.9]].forEach(([bx, bz]) => {
    placeFBX(group, 'Chain_Bollard.fbx', { x: bx, y: 0, z: bz, targetHeight: 0.95 });
  });

  // Real 3D Japanese Trees (Ginkgo Gold, Maple Red, Camphor) + Flower Bushes!
  const treePlacements = [
    [-6.2, -9.8, 'Tree_Ginkgo_Gold.fbx'],
    [6.2, -9.8, 'Tree_Maple_Red.fbx'],
    [-6.2, 10.8, 'Tree_Maple_Red.fbx'],
    [6.2, 10.8, 'Tree_Ginkgo_Gold.fbx'],
    [-5.8, 22.5, 'Tree_Camphor.fbx'],
    [5.8, 22.5, 'Tree_Ginkgo_Gold.fbx'],
    [-23.5, 4.2, 'Tree_Maple_Red.fbx'],
    [23.5, 4.2, 'Tree_Camphor.fbx'],
    [-23.5, 9.5, 'Tree_Ginkgo_Gold.fbx'],
    [23.5, 9.5, 'Tree_Maple_Red.fbx']
  ];
  treePlacements.forEach(([tx, tz, file], idx) => {
    const fallback = makeSakuraTreeLush();
    fallback.position.set(tx, 0, tz);
    group.add(fallback);
    placeFBX(group, file, {
      x: tx, y: 0, z: tz, rotY: idx * 0.9, targetHeight: 4.8, placeholder: fallback
    });
    obstacles.push({ x: tx, z: tz, r: 0.95 });
  });

  // Real 3D Azalea & Hydrangea Bushes flanking walkways
  [
    [-7.4, -4.6, 'Bush_Azalea_Pink.fbx'],
    [7.4, -4.6, 'Bush_Hydrangea_Blue.fbx'],
    [-7.4, 19.6, 'Bush_Hydrangea_Blue.fbx'],
    [7.4, 19.6, 'Bush_Azalea_Pink.fbx']
  ].forEach(([bx, bz, file]) => {
    placeFBX(group, file, { x: bx, y: 0, z: bz, targetHeight: 1.05 });
  });

  // Real 3D Tokyo Road Lamps (with 4 shared night PointLights for 60fps iPad performance!)
  const lampCoords = [
    [-4.6, 1.8, true, Math.PI / 2], [4.6, 1.8, true, -Math.PI / 2],
    [-4.6, 9.8, true, Math.PI / 2], [4.6, 9.8, true, -Math.PI / 2],
    [-4.6, -9.2, false, Math.PI / 2], [4.6, -9.2, false, -Math.PI / 2],
    [-4.6, 18.5, false, Math.PI / 2], [4.6, 18.5, false, -Math.PI / 2]
  ];
  lampCoords.forEach(([lx, lz, hasLight, rot]) => {
    const lg = new THREE.Group();
    lg.position.set(lx, 0, lz);
    const poleFallback = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.8, 8), mat(0x1e293b, { metalness: 0.7 }));
    poleFallback.position.y = 1.9;
    lg.add(poleFallback);
    placeFBX(lg, 'Road_Lamp.fbx', { x: 0, y: 0, z: 0, rotY: rot, targetHeight: 4.5, placeholder: poleFallback });
    if (hasLight) {
      const pl = new THREE.PointLight(0xffdf80, 0, 16, 1.5);
      pl.position.set(0, 4.1, 0);
      lampLights.push(pl);
      lg.add(pl);
    }
    group.add(lg);
  });

  // Strolling Chibi Tokyo Citizens along sidewalks!
  const walkers = [
    { x1: -5.0, z1: -7.0, x2: -5.0, z2: 19.0, speed: 1.55, phase: 0.1, cfg: { shirt: 0x3b82f6, hair: 0x1e293b } },
    { x1: 5.0, z1: 19.0, x2: 5.0, z2: -7.0, speed: 1.4, phase: 0.55, cfg: { shirt: 0xf43f5e, hair: 0x78350f } },
    { x1: -22.0, z1: 2.0, x2: 22.0, z2: 2.0, speed: 1.65, phase: 0.3, cfg: { shirt: 0x10b981, hair: 0x0f172a } }
  ];
  walkers.forEach(w => {
    const npc = makeChibiNPC(w.cfg);
    group.add(npc);
    animCallbacks.push(t => {
      const u = (Math.sin(t * 0.22 * w.speed + w.phase * 6) + 1) * 0.5;
      const nx = w.x1 + (w.x2 - w.x1) * u;
      const nz = w.z1 + (w.z2 - w.z1) * u;
      const dir = Math.cos(t * 0.22 * w.speed + w.phase * 6) >= 0 ? 0 : Math.PI;
      npc.position.set(nx, Math.abs(Math.sin(t * 7)) * 0.08, nz);
      npc.rotation.y = Math.atan2(w.x2 - w.x1, w.z2 - w.z1) + dir;
    });
  });

  // ============================================================
  // 5. GRAND OUTER TOKYO SKYLINE (USER'S REAL 3D BUILDINGS!), MONORAIL & PETALS
  // ============================================================
  const tower = makeTokyoTowerGrand();
  tower.group.position.set(0, 0, -34);
  group.add(tower.group);
  animCallbacks.push(t => {
    tower.beacon.material.emissiveIntensity = 1.1 + Math.sin(t * 5) * 0.8;
  });

  // User's Authentic 3D Japanese Buildings framing the entire Tokyo skyline!
  const realBuildings = [
    [-21, -28.5, 0, 11.5, '06_Bookshop_Whole.fbx'],
    [-11, -28.5, 0, 13.5, '07_Corner_Whole.fbx'],
    [11, -28.5, 0, 13.0, '06_Bookshop_Whole.fbx'],
    [21, -28.5, 0, 12.0, '07_Corner_Whole.fbx'],
    [-28.5, -13.0, Math.PI / 2, 7.8, '01_Conbini_Whole.fbx'],
    [-28.5, 5.5, Math.PI / 2, 8.2, '02_Ramen_Whole.fbx'],
    [-28.5, 20.0, Math.PI / 2, 9.2, '03_Shophouse_Whole.fbx'],
    [28.5, -13.0, -Math.PI / 2, 8.2, '02_Ramen_Whole.fbx'],
    [28.5, 5.5, -Math.PI / 2, 7.8, '01_Conbini_Whole.fbx'],
    [28.5, 20.0, -Math.PI / 2, 9.2, '03_Shophouse_Whole.fbx']
  ];
  realBuildings.forEach(([x, z, rotY, targetH, file]) => {
    const ph = makeSkyscraper(7, targetH, 6, 0x1e293b, 0x38bdf8, null);
    ph.group.position.set(x, 0, z);
    winMats.push(ph.winMat);
    group.add(ph.group);
    placeFBX(group, file, { x, y: 0, z, rotY, targetHeight: targetH, placeholder: ph.group });
  });

  // Elevated Yamanote / Tokyo Monorail Viaduct + Animated Gliding Train!
  const viaduct = new THREE.Mesh(new THREE.BoxGeometry(84, 0.7, 2.4), mat(0x475569, { roughness: 0.7 }));
  viaduct.position.set(0, 6.2, -24.5);
  group.add(viaduct);
  for (let px = -32; px <= 32; px += 16) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.2, 1.6), mat(0x334155));
    pier.position.set(px, 3.1, -24.5);
    group.add(pier);
  }
  const train = new THREE.Group();
  train.position.set(-40, 7.1, -24.5);
  for (let c = 0; c < 3; c++) {
    const car = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.25, 1.65), mat(0xf8fafc, { roughness: 0.25 }));
    car.position.x = c * 5.6;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.26, 0.24, 1.7), mat(0x22c55e, { emissive: 0x16a34a, emissiveIntensity: 0.6 }));
    stripe.position.set(c * 5.6, -0.1, 0);
    const wins = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.42, 1.72), mat(0xfef08a, { emissive: 0xfef08a, emissiveIntensity: 1.0 }));
    wins.position.set(c * 5.6, 0.22, 0);
    train.add(car, stripe, wins);
  }
  group.add(train);
  animCallbacks.push((t, dt) => {
    train.position.x += dt * 9.5;
    if (train.position.x > 46) train.position.x = -56;
  });

  // Drifting 3D Pink Sakura Petals across Tokyo!
  const petals = [];
  const petalGeo = new THREE.PlaneGeometry(0.18, 0.12);
  const petalMat = new THREE.MeshBasicMaterial({ color: 0xf9a8d4, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 42; i++) {
    const p = new THREE.Mesh(petalGeo, petalMat);
    p.position.set((Math.random() - 0.5) * 44, 1 + Math.random() * 7, (Math.random() - 0.5) * 44);
    group.add(p);
    petals.push({ mesh: p, spd: 0.7 + Math.random() * 0.6, seed: Math.random() * 10 });
  }
  animCallbacks.push((t, dt) => {
    for (const p of petals) {
      p.mesh.position.y -= p.spd * dt;
      p.mesh.position.x += Math.sin(t * 1.5 + p.seed) * 0.6 * dt;
      p.mesh.rotation.x += dt * 2.2;
      p.mesh.rotation.z += dt * 1.7;
      if (p.mesh.position.y < 0.1) {
        p.mesh.position.y = 7.5;
        p.mesh.position.x = (Math.random() - 0.5) * 44;
      }
    }
  });

  return {
    group,
    halfSize: TOKYO_HALF,
    obstacles,
    boxObstacles,
    stations,
    buildings,
    lampLights,
    winMats,
    updateWorld(t, dt, playerX, playerZ) {
      for (const cb of animCallbacks) cb(t, dt);
      let activeBuilding = null;
      for (const b of buildings) {
        for (const h of b.animHooks) h(t, dt);

        // Automatic Sliding Glass Doors
        const distDoor = Math.hypot(playerX - b.doorX, playerZ - b.doorZ);
        const wantDoor = distDoor < 3.9 ? 1 : 0;
        b.doorOpen += (wantDoor - b.doorOpen) * Math.min(1, dt * 9);
        const slideOffset = b.doorOpen * (b.panelW * 0.92);
        b.doorL.position.x = -b.panelW / 2 - slideOffset;
        b.doorR.position.x = b.panelW / 2 + slideOffset;

        // X-Ray Roof & South-Wall Cutaway when Player enters Building!
        const inside =
          playerX >= b.bounds.minX &&
          playerX <= b.bounds.maxX &&
          playerZ >= b.bounds.minZ &&
          playerZ <= b.bounds.maxZ;
        if (inside) activeBuilding = b;

        const wantCut = inside ? 1 : 0;
        b.cutaway += (wantCut - b.cutaway) * Math.min(1, dt * 10);

        // Smooth roof lift + hide
        b.roofGroup.position.y = b.cutaway * 2.4;
        b.roofGroup.visible = b.cutaway < 0.35;

        // Smooth Sims-style South Upper Wall lower-away so camera sees 100% of interior!
        const wallScale = Math.max(0.01, 1 - b.cutaway * 0.98);
        b.southUpperGroup.scale.y = wallScale;
        b.southUpperGroup.visible = b.cutaway < 0.92;

        // Gentle bob on exterior floating label (hides when inside!)
        b.labelSprite.visible = b.cutaway < 0.25;
        b.labelSprite.position.y = 4.65 + Math.sin(t * 2.6 + b.cx) * 0.14;
      }
      return activeBuilding;
    }
  };
}
