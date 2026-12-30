import * as THREE from 'three';
import { WORLD_HALF, TOWER_ARENA_HALF, TOWER_FLOORS } from './data.js';
import { buildTokyoMetropolis } from './tokyoHub.js';
import { placeModel } from './assetLoader.js';
import {
  getLushGrassTextures,
  getParkStoneTextures,
  getIndustrialConcreteTextures,
  getStormAsphaltTextures,
  getTowerDeckTextures
} from './textures.js';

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

function makeFloatingTag(text, accentHex, scaleW = 4.2) {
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

function makeStationPad(color, labelText = null, isPortal = true) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9, 2.15, 0.18, 20),
    mat(0x0f172a, { roughness: 0.35, metalness: 0.6 })
  );
  ring.position.y = 0.09;
  ring.receiveShadow = true;
  g.add(ring);

  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.72, 0.09, 8, 28),
    mat(color, { emissive: color, emissiveIntensity: 1.25 })
  );
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = 0.22;
  g.add(glowRing);

  let prop = null;
  if (isPortal) {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.18, 10, 26, Math.PI),
      mat(color, { emissive: color, emissiveIntensity: 1.05, metalness: 0.5 })
    );
    arch.position.y = 1.35;
    arch.castShadow = true;
    const vortex = new THREE.Mesh(
      new THREE.CircleGeometry(1.36, 24),
      mat(color, { emissive: color, emissiveIntensity: 0.85, transparent: true, opacity: 0.36, side: THREE.DoubleSide })
    );
    vortex.position.y = 1.35;
    g.add(arch, vortex);
    prop = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.36, 0),
      mat(0xfef08a, { emissive: color, emissiveIntensity: 1.4 })
    );
    prop.position.y = 1.45;
    g.add(prop);
  }

  let label = null;
  if (labelText) {
    label = makeFloatingTag(labelText, color, 4.4);
    label.position.set(0, 3.15, 0);
    g.add(label);
  }

  return { group: g, glowRing, prop, label };
}

function makeCampMarker(x, z, color = 0xef4444) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(4.2, 4.55, 28),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.035, z);
  return ring;
}

// Deterministic pseudo-random for rich, repeatable huge maps
function mkRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ============================================================
// 12-FLOOR RIDER BATTLE TOWER ARENA (SKY-DECK FLOATING OVER TOKYO!)
// ============================================================
export function buildTowerFloorWorld(floorNum = 1) {
  const cfg = TOWER_FLOORS[Math.max(0, Math.min(TOWER_FLOORS.length - 1, floorNum - 1))];
  const half = TOWER_ARENA_HALF;
  const group = new THREE.Group();
  const obstacles = [];
  const boxObstacles = [];
  const occluders = [];
  const stations = [];
  const lampLights = [];
  const winMats = [];

  const accentInt = parseInt(cfg.accent.replace('#', ''), 16);

  // Armored High-Tech Hex Deck Floor with BumpMap!
  const deckTex = getTowerDeckTextures(8, cfg.accent);
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(half * 2 + 2, 1.2, half * 2 + 2),
    new THREE.MeshStandardMaterial({
      map: deckTex.map,
      bumpMap: deckTex.bumpMap,
      bumpScale: 0.08,
      roughness: 0.36,
      metalness: 0.48
    })
  );
  ground.position.y = -0.6;
  ground.receiveShadow = true;
  group.add(ground);

  // Glowing Neon Deck Rim & Center Combat Arena Ring
  const rimMat = mat(accentInt, { emissive: accentInt, emissiveIntensity: 1.35, roughness: 0.2 });
  [
    [0, -half - 0.8, half * 2 + 2, 0.35],
    [0, half + 0.8, half * 2 + 2, 0.35],
    [-half - 0.8, 0, 0.35, half * 2 + 2],
    [half + 0.8, 0, 0.35, half * 2 + 2]
  ].forEach(([rx, rz, rw, rd]) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.32, rd), rimMat);
    bar.position.set(rx, 0.16, rz);
    group.add(bar);
  });

  const centerRing = new THREE.Mesh(
    new THREE.RingGeometry(5.6, 6.0, 36),
    new THREE.MeshBasicMaterial({ color: accentInt, transparent: true, opacity: 0.52, side: THREE.DoubleSide })
  );
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.y = 0.025;
  group.add(centerRing);

  // Corner Neon Pylons + Lights
  [[-half + 1.4, -half + 1.4], [half - 1.4, -half + 1.4], [-half + 1.4, half - 1.4], [half - 1.4, half - 1.4]].forEach(([px, pz]) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 6.2, 8), mat(0x1e293b, { metalness: 0.7, roughness: 0.3 }));
    col.position.set(px, 3.1, pz);
    col.castShadow = true;
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), rimMat);
    beacon.position.set(px, 6.6, pz);
    const pl = new THREE.PointLight(accentInt, 1.4, 22, 1.4);
    pl.position.set(px, 5.2, pz);
    lampLights.push(pl);
    group.add(col, beacon, pl);
    obstacles.push({ x: px, z: pz, r: 1.0 });
  });

  // Perimeter Guardrails & Tactical Cover Sandbags/Containers
  for (let i = -12; i <= 12; i += 6) {
    placeModel(group, 'Road_Fence_Straight.glb', { x: i, y: 0, z: -half + 0.4, rotY: 0, targetHeight: 1.0, castShadow: false });
    placeModel(group, 'Road_Fence_Straight.glb', { x: i, y: 0, z: half - 0.4, rotY: Math.PI, targetHeight: 1.0, castShadow: false });
    placeModel(group, 'Road_Fence_Straight.glb', { x: -half + 0.4, y: 0, z: i, rotY: Math.PI / 2, targetHeight: 1.0, castShadow: false });
    placeModel(group, 'Road_Fence_Straight.glb', { x: half - 0.4, y: 0, z: i, rotY: -Math.PI / 2, targetHeight: 1.0, castShadow: false });
  }

  // 4 Tactical Cover Points around the Arena
  const covers = [[-7.2, -5.8], [7.2, -5.8], [-7.2, 5.8], [7.2, 5.8]];
  covers.forEach(([cx, cz], idx) => {
    const useWall = (floorNum + idx) % 2 === 0;
    placeModel(group, useWall ? 'Sandbag_Wall.glb' : 'Tyre_Stack.glb', {
      x: cx, y: 0, z: cz, rotY: idx * Math.PI * 0.5, targetHeight: useWall ? 1.3 : 1.45, castShadow: true
    });
    obstacles.push({ x: cx, z: cz, r: 1.25 });
  });

  // Distant Tokyo Skyscrapers rising dramatically below the floating Sky-Deck!
  const skyTowers = [
    [-28, -28, '13_Glass_Whole.glb', 36],
    [28, -28, '12_Hotel_Whole.glb', 30],
    [-30, 12, '10_Office_Whole.glb', 26],
    [30, 12, '11_Condo_Whole.glb', 28],
    [0, -34, '13_Glass_Whole.glb', 40]
  ];
  skyTowers.forEach(([tx, tz, file, th]) => {
    placeModel(group, file, { x: tx, y: -14, z: tz, targetHeight: th, castShadow: false });
  });

  // North Elevator Portal (Unlocks & glows bright gold/cyan once floor is cleared!)
  const nextLabel = floorNum < 12 ? `🔼 ขึ้นชั้น ${floorNum + 1} / 12` : '🏆 พิชิตยอดหอคอย! (เริ่มใหม่ / กลับเมือง)';
  const nextPad = makeStationPad(floorNum < 12 ? 0xfacc15 : 0x38bdf8, nextLabel, true);
  nextPad.group.position.set(0, 0, -half + 3.4);
  nextPad.group.visible = false; // Activated when floor enemies are cleared!
  group.add(nextPad.group);

  // South Exit Portal (Returns Rider right outside the physical 3D Tower in the farming zone!)
  const retPad = makeStationPad(0x38bdf8, '🗺️ ออกจากหอคอย (กลับด่านฟาร์ม)', true);
  retPad.group.position.set(0, 0, half - 3.2);
  group.add(retPad.group);
  stations.push({ id: 'exit_tower', label: 'ออกจากหอคอย (กลับสู่หน้าหอคอยในด่านฟาร์ม)', icon: '🗺️', x: 0, z: half - 3.2, r: 2.8, action: 'exit_tower', mesh: retPad });

  return {
    group,
    halfSize: half,
    obstacles,
    boxObstacles,
    occluders,
    stations,
    buildings: [],
    lampLights,
    winMats,
    packSpawns: [],
    towerNextPad: nextPad,
    towerFloorCfg: cfg,
    updateWorld: () => null
  };
}

// ============================================================
// MASSIVE 108x108 OPEN FARMING ZONES WITH RICH PBR TEXTURES!
// ============================================================
export function buildZoneWorld(zone, towerFloor = 1) {
  if (zone.id === 'tokyo') {
    return buildTokyoMetropolis();
  }
  if (zone.id === 'tower_climb' || zone.isTower) {
    return buildTowerFloorWorld(towerFloor);
  }

  const half = WORLD_HALF; // 54 => 108x108 HUGE open world!
  const group = new THREE.Group();
  const obstacles = [];
  const boxObstacles = [];
  const occluders = [];
  const stations = [];
  const lampLights = [];
  const winMats = [];
  const rand = mkRand(zone.id.charCodeAt(0) * 9973 + zone.id.length * 131);

  const registerOcc = ({ anchor, mats, worldBox }) => {
    if (mats && mats.length) {
      occluders.push({ group: anchor, mats, worldBox, fade: 0 });
    }
  };

  // 8 Huge Monster Pack Camp Locations spread across the entire 108x108 world!
  // ('n' camp guards the grand approach leading up to the physical 42m Rider Tower!)
  const packSpawns = [
    { id: 'nw', x: -30, z: -26, label: 'แคมป์ตะวันตกเฉียงเหนือ' },
    { id: 'ne', x: 30,  z: -26, label: 'แคมป์ตะวันออกเฉียงเหนือ' },
    { id: 'w',  x: -36, z: 2,   label: 'แคมป์ป่าตะวันตก' },
    { id: 'e',  x: 36,  z: 2,   label: 'แคมป์โซนตะวันออก' },
    { id: 'c',  x: 0,   z: -8,  label: 'ลานกลางด่าน' },
    { id: 'sw', x: -30, z: 28,  label: 'แคมป์ตะวันตกเฉียงใต้' },
    { id: 'se', x: 30,  z: 28,  label: 'แคมป์ตะวันออกเฉียงใต้' },
    { id: 'n',  x: 0,   z: -24, label: 'กองกำลังเฝ้าหน้าหอคอย' }
  ];

  // Helper to ensure props never block player spawn (0, 40), the physical 3D Tower forecourt, or camp centers
  const isClearSpot = (x, z, minClear = 5.2) => {
    if (Math.hypot(x, z - 40) < 9.5) return false;       // player spawn & return portal
    if (Math.hypot(x, z + 42) < 14.5) return false;      // physical 42m Rider Tower & grand entrance plaza!
    if (Math.abs(x) < 4.5 && Math.abs(z) < 46) return false; // central north-south lane
    if (Math.abs(z) < 4.5 && Math.abs(x) < 44) return false; // central east-west lane
    for (const c of packSpawns) {
      if (Math.hypot(x - c.x, z - c.z) < minClear) return false;
    }
    return true;
  };

  // 1. RICH PBR TEXTURED GROUND (NO MORE FLAT PLAY-DOH!)
  let groundMat;
  if (zone.id === 'shibuya') {
    const gt = getLushGrassTextures(22);
    groundMat = new THREE.MeshStandardMaterial({
      map: gt.map,
      bumpMap: gt.bumpMap,
      bumpScale: 0.14,
      roughness: 0.92,
      metalness: 0.02
    });
  } else if (zone.id === 'bay') {
    const ct = getIndustrialConcreteTextures(20);
    groundMat = new THREE.MeshStandardMaterial({
      map: ct.map,
      bumpMap: ct.bumpMap,
      bumpScale: 0.1,
      roughness: 0.84,
      metalness: 0.08
    });
  } else if (zone.id === 'bridge') {
    const st = getStormAsphaltTextures(20);
    groundMat = new THREE.MeshStandardMaterial({
      map: st.map,
      bumpMap: st.bumpMap,
      bumpScale: 0.12,
      roughness: 0.56,
      metalness: 0.18
    });
  } else {
    const tt = getTowerDeckTextures(18, '#a855f7');
    groundMat = new THREE.MeshStandardMaterial({
      map: tt.map,
      bumpMap: tt.bumpMap,
      bumpScale: 0.09,
      roughness: 0.36,
      metalness: 0.45
    });
  }

  const ground = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 24, 0.8, half * 2 + 24), groundMat);
  ground.position.y = -0.4;
  ground.receiveShadow = true;
  group.add(ground);

  // Subtle tactical ring markers around each Monster Pack Camp
  const campColor = zone.id === 'shibuya' ? 0xf59e0b : zone.id === 'bay' ? 0xef4444 : zone.id === 'bridge' ? 0x38bdf8 : 0xa855f7;
  packSpawns.forEach(c => group.add(makeCampMarker(c.x, c.z, campColor)));

  // 2. ZONE-SPECIFIC ARCHITECTURE, PATHS, FOLIAGE & PROPS!
  if (zone.id === 'shibuya') {
    // Lush Yoyogi Park & Shibuya Outskirts: Stone Cross Paths + Central Stone Plaza!
    const pathNS = getParkStoneTextures(3, 28);
    const pNS = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, half * 2 - 4),
      new THREE.MeshStandardMaterial({ map: pathNS.map, bumpMap: pathNS.bumpMap, bumpScale: 0.08, roughness: 0.82 })
    );
    pNS.rotation.x = -Math.PI / 2;
    pNS.position.y = 0.02;
    pNS.receiveShadow = true;
    const pathEW = getParkStoneTextures(28, 3);
    const pEW = new THREE.Mesh(
      new THREE.PlaneGeometry(half * 2 - 4, 7.2),
      new THREE.MeshStandardMaterial({ map: pathEW.map, bumpMap: pathEW.bumpMap, bumpScale: 0.08, roughness: 0.82 })
    );
    pEW.rotation.x = -Math.PI / 2;
    pEW.position.y = 0.022;
    pEW.receiveShadow = true;
    const plazaTex = getParkStoneTextures(6, 6);
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(8.8, 9.2, 0.08, 28),
      new THREE.MeshStandardMaterial({ map: plazaTex.map, bumpMap: plazaTex.bumpMap, bumpScale: 0.08, roughness: 0.8 })
    );
    plaza.position.y = 0.03;
    plaza.receiveShadow = true;
    group.add(pNS, pEW, plaza);

    // 44 Lush 3D Japanese Trees scattered across the huge 108x108 meadow (occludable!)
    const treeModels = [
      'Tree_Maple_Red.glb', 'Tree_Maple_Red_B.glb',
      'Tree_Ginkgo_Gold.glb', 'Tree_Ginkgo_Gold_B.glb',
      'Tree_Camphor.glb', 'Tree_Camphor_B.glb',
      'Tree_Keyaki.glb', 'Tree_Keyaki_B.glb',
      'Tree_Maple_Green.glb', 'Tree_Ginkgo_Green.glb',
      'Tree_Pine.glb', 'Bamboo_Clump.glb'
    ];
    let placedTrees = 0;
    for (let tries = 0; tries < 220 && placedTrees < 44; tries++) {
      const tx = (rand() - 0.5) * (half * 1.84);
      const tz = (rand() - 0.5) * (half * 1.84);
      if (!isClearSpot(tx, tz, 6.2)) continue;
      if (obstacles.some(o => Math.hypot(tx - o.x, tz - o.z) < 5.6)) continue;
      const f = treeModels[placedTrees % treeModels.length];
      const th = f.includes('Bamboo') ? 4.4 : (5.0 + rand() * 2.2);
      placeModel(group, f, {
        x: tx, y: 0, z: tz, rotY: rand() * Math.PI * 2, targetHeight: th,
        occludable: true, castShadow: placedTrees < 22, onPlaced: registerOcc
      });
      obstacles.push({ x: tx, z: tz, r: 0.95 });
      placedTrees++;
    }

    // 95 3D Grass Tufts, Ferns, Broadleaf & Wildflower Bushes so the meadow feels alive in 3D!
    const floraModels = [
      'Grass_Tall.glb', 'Grass_Tall.glb', 'Fern.glb', 'Fern.glb', 'Broadleaf.glb',
      'Bush_Azalea_Pink.glb', 'Bush_Azalea_Red.glb', 'Bush_Hydrangea_Blue.glb',
      'Bush_Hydrangea_Purple.glb', 'Bush_Camellia.glb', 'Bush_Low.glb', 'Bush_Round.glb',
      'Hedge_Flower_2.glb'
    ];
    for (let i = 0; i < 96; i++) {
      const gx = (rand() - 0.5) * (half * 1.88);
      const gz = (rand() - 0.5) * (half * 1.88);
      if (Math.abs(gx) < 4.3 || Math.abs(gz) < 4.3) continue;
      if (Math.hypot(gx, gz + 41.5) < 12.8) continue;
      const f = floraModels[i % floraModels.length];
      const gh = f.startsWith('Grass') || f === 'Fern.glb' ? (0.85 + rand() * 0.45) : (1.0 + rand() * 0.45);
      placeModel(group, f, { x: gx, y: 0, z: gz, rotY: rand() * Math.PI * 2, targetHeight: gh, castShadow: false });
    }

    // Park Café rest corners & Path Lamps along the park walkways!
    [[-6.5, -18], [6.5, -18], [-6.5, 18], [6.5, 18], [-22, -6], [22, -6], [-22, 6], [22, 6]].forEach(([lx, lz], idx) => {
      placeModel(group, 'Path_Lamp.glb', { x: lx, y: 0, z: lz, rotY: idx * 0.8, targetHeight: 3.8, castShadow: false });
      if (idx < 4) {
        const pl = new THREE.PointLight(0xffdf80, 0, 22, 1.4);
        pl.position.set(lx, 3.6, lz);
        lampLights.push(pl);
        group.add(pl);
      }
    });
    placeModel(group, 'Rider_Cafe_Set.glb', { x: 8.8, y: 0, z: 36.5, rotY: -Math.PI / 2, targetHeight: 1.4 });
    placeModel(group, 'Street_Drink_Machine.glb', { x: -8.8, y: 0, z: 36.5, rotY: Math.PI / 2, targetHeight: 2.3 });
    obstacles.push({ x: 8.8, z: 36.5, r: 1.2 }, { x: -8.8, z: 36.5, r: 1.0 });

    // Distant Tokyo Suburban Skyline ringing the massive park perimeter!
    const ringBlds = ['08_Flats_Whole.glb', '06_Bookshop_Whole.glb', '04_Diner_Whole.glb', '10_Office_Whole.glb', '11_Condo_Whole.glb', '12_Hotel_Whole.glb', '09_Pencil_Whole.glb'];
    for (let i = -48; i <= 48; i += 16) {
      placeModel(group, ringBlds[Math.abs(i) % ringBlds.length], { x: i, y: 0, z: -half - 9, rotY: 0, targetHeight: 16 + (Math.abs(i) % 10), castShadow: false });
      placeModel(group, ringBlds[(Math.abs(i) + 2) % ringBlds.length], { x: -half - 9, y: 0, z: i, rotY: Math.PI / 2, targetHeight: 15 + (Math.abs(i) % 8), castShadow: false });
      placeModel(group, ringBlds[(Math.abs(i) + 4) % ringBlds.length], { x: half + 9, y: 0, z: i, rotY: -Math.PI / 2, targetHeight: 15 + (Math.abs(i) % 8), castShadow: false });
    }
  } else if (zone.id === 'bay') {
    // Massive Tokyo Bay Container Dockyard: Yellow Hazard Lanes + 18 Containers + Sandbags + Tyres!
    const yellowLine = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    [-4.2, 4.2].forEach(x => {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(0.32, half * 2 - 6), yellowLine);
      l.rotation.x = -Math.PI / 2;
      l.position.set(x, 0.025, 0);
      group.add(l);
    });
    [-4.2, 4.2].forEach(z => {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(half * 2 - 6, 0.32), yellowLine);
      l.rotation.x = -Math.PI / 2;
      l.position.set(0, 0.025, z);
      group.add(l);
    });

    const dockSpots = [
      [-18, -16, 0], [18, -16, Math.PI / 2], [-18, 16, Math.PI / 2], [18, 16, 0],
      [-42, -16, 0], [42, -16, 0], [-42, 16, 0], [42, 16, 0],
      [-18, -38, Math.PI / 2], [18, -38, Math.PI / 2], [-18, 36, 0], [18, 36, 0],
      [-26, -8, Math.PI / 2], [26, -8, Math.PI / 2], [-26, 14, 0], [26, 14, 0],
      [-12, -26, 0], [12, -26, 0]
    ];
    dockSpots.forEach(([x, z, rot], i) => {
      placeModel(group, 'Cargo_Container.glb', {
        x, y: 0, z, rotY: rot, targetHeight: 2.8, occludable: true, castShadow: i < 10, onPlaced: registerOcc
      });
      obstacles.push({ x, z, r: 2.1 });
    });

    for (let i = 0; i < 34; i++) {
      const px = (rand() - 0.5) * (half * 1.82);
      const pz = (rand() - 0.5) * (half * 1.82);
      if (!isClearSpot(px, pz, 5.5) || obstacles.some(o => Math.hypot(px - o.x, pz - o.z) < 4.5)) continue;
      const props = ['Sandbag_Wall.glb', 'Tyre_Stack.glb', 'Cardboard_Boxes.glb', 'Drink_Corner_With_Bins.glb'];
      const f = props[i % props.length];
      placeModel(group, f, { x: px, y: 0, z: pz, rotY: rand() * Math.PI * 2, targetHeight: f.includes('Drink') ? 2.2 : 1.45, castShadow: false });
      obstacles.push({ x: px, z: pz, r: 1.2 });
    }

    [[-6, -30], [6, -30], [-6, 0], [6, 0], [-6, 30], [6, 30], [-30, -6], [30, -6]].forEach(([lx, lz], idx) => {
      placeModel(group, 'Road_Lamp.glb', { x: lx, y: 0, z: lz, rotY: lx < 0 ? Math.PI / 2 : -Math.PI / 2, targetHeight: 5.2, castShadow: false });
      if (idx < 6) {
        const pl = new THREE.PointLight(0xffdf80, 0, 26, 1.35);
        pl.position.set(lx, 4.8, lz);
        lampLights.push(pl);
        group.add(pl);
      }
    });

    // Waterfront Industrial Skyline
    for (let i = -48; i <= 48; i += 16) {
      placeModel(group, i % 32 === 0 ? '10_Office_Whole.glb' : '12_Hotel_Whole.glb', { x: i, y: 0, z: -half - 10, rotY: 0, targetHeight: 22, castShadow: false });
    }
  } else if (zone.id === 'bridge') {
    // Massive Storm-Swept Highway Bridge Plaza
    const yellowLine = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const whiteLine = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    [-0.3, 0.3].forEach(x => {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(0.18, half * 2 - 4), yellowLine);
      l.rotation.x = -Math.PI / 2;
      l.position.set(x, 0.025, 0);
      group.add(l);
    });
    for (let z = -half + 6; z <= half - 6; z += 5.5) {
      [-9.5, 9.5, -24, 24].forEach(x => {
        const d = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 2.6), whiteLine);
        d.rotation.x = -Math.PI / 2;
        d.position.set(x, 0.025, z);
        group.add(d);
      });
    }

    // Highway Guardrails & Storm Barricades
    for (let z = -44; z <= 44; z += 8.8) {
      placeModel(group, 'Road_Fence_Straight.glb', { x: -half + 1.2, y: 0, z, rotY: Math.PI / 2, targetHeight: 1.05, castShadow: false });
      placeModel(group, 'Road_Fence_Straight.glb', { x: half - 1.2, y: 0, z, rotY: -Math.PI / 2, targetHeight: 1.05, castShadow: false });
    }
    for (let i = 0; i < 38; i++) {
      const px = (rand() - 0.5) * (half * 1.78);
      const pz = (rand() - 0.5) * (half * 1.78);
      if (!isClearSpot(px, pz, 5.8) || obstacles.some(o => Math.hypot(px - o.x, pz - o.z) < 5.0)) continue;
      const pick = i % 3 === 0 ? 'Cargo_Container.glb' : i % 3 === 1 ? 'Sandbag_Wall.glb' : 'Tyre_Stack.glb';
      placeModel(group, pick, { x: px, y: 0, z: pz, rotY: rand() * Math.PI, targetHeight: pick.includes('Cargo') ? 2.6 : 1.45, occludable: pick.includes('Cargo'), castShadow: false, onPlaced: pick.includes('Cargo') ? registerOcc : null });
      obstacles.push({ x: px, z: pz, r: pick.includes('Cargo') ? 2.0 : 1.25 });
    }

    // Glowing Storm Pylons & Street Lamps
    [[-14, -30], [14, -30], [-14, 0], [14, 0], [-14, 30], [14, 30]].forEach(([lx, lz]) => {
      placeModel(group, 'Road_Lamp.glb', { x: lx, y: 0, z: lz, rotY: lx < 0 ? Math.PI / 2 : -Math.PI / 2, targetHeight: 5.2, castShadow: false });
      const pl = new THREE.PointLight(0x38bdf8, 0.8, 26, 1.35);
      pl.position.set(lx, 4.8, lz);
      lampLights.push(pl);
      group.add(pl);
    });
  } else {
    // Grand Tokyo Tower Rooftop Open Zone (108x108 Neon Sky Deck!)
    const neonMat = mat(0xa855f7, { emissive: 0xa855f7, emissiveIntensity: 1.3 });
    for (let i = 0; i < 26; i++) {
      const px = (rand() - 0.5) * (half * 1.75);
      const pz = (rand() - 0.5) * (half * 1.75);
      if (!isClearSpot(px, pz, 6.2) || obstacles.some(o => Math.hypot(px - o.x, pz - o.z) < 6.0)) continue;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 3.8, 8), mat(0x1e1b4b, { metalness: 0.7, roughness: 0.25 }));
      pillar.position.set(px, 1.9, pz);
      pillar.castShadow = i < 12;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.08, 6, 18), neonMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(px, 3.4, pz);
      group.add(pillar, ring);
      obstacles.push({ x: px, z: pz, r: 1.4 });
    }
    [[-16, -24], [16, -24], [-16, 24], [16, 24]].forEach(([lx, lz]) => {
      const pl = new THREE.PointLight(0xa855f7, 1.4, 30, 1.3);
      pl.position.set(lx, 5.5, lz);
      lampLights.push(pl);
      group.add(pl);
    });
    for (let i = -48; i <= 48; i += 24) {
      placeModel(group, '13_Glass_Whole.glb', { x: i, y: -12, z: -half - 12, targetHeight: 38, castShadow: false });
    }
  }

  // 3. RETURN WARP PORTAL (South Spawn)
  const ret = makeStationPad(0x38bdf8, '🗼 กลับโตเกียว / เลือกด่าน', true);
  ret.group.position.set(0, 0, 44);
  group.add(ret.group);
  stations.push({ id: 'warp', label: 'กลับเมืองโตเกียว / เลือกด่าน', icon: '🗼', x: 0, z: 44, r: 2.8, action: 'stageModal', mesh: ret });

  // 4. GIANT PHYSICAL 3D RIDER BATTLE TOWER LANDMARK (12 FLOORS!) STANDING RIGHT INSIDE THE FARMING MAP!
  const towerZ = -44.5;
  const towerForecourt = new THREE.Mesh(
    new THREE.CylinderGeometry(11.2, 12.2, 0.24, 12),
    mat(0x1e293b, { roughness: 0.45, metalness: 0.45 })
  );
  towerForecourt.position.set(0, 0.12, -41.5);
  towerForecourt.receiveShadow = true;
  group.add(towerForecourt);

  const plazaRim = new THREE.Mesh(
    new THREE.TorusGeometry(10.8, 0.16, 8, 36),
    mat(0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 1.25 })
  );
  plazaRim.rotation.x = Math.PI / 2;
  plazaRim.position.set(0, 0.26, -41.5);
  group.add(plazaRim);

  // Towering 42m 3D Glass Skyscraper serving as the physical 12-Floor Rider Tower!
  placeModel(group, '13_Glass_Whole.glb', {
    x: 0,
    y: 0.24,
    z: towerZ,
    rotY: 0,
    targetHeight: 42.0,
    occludable: true,
    castShadow: true,
    onPlaced: registerOcc
  });
  boxObstacles.push({ minX: -5.2, maxX: 5.2, minZ: towerZ - 4.8, maxZ: towerZ + 4.4 });

  // Dramatic Floating Neon Rings encircling the physical Tower + Golden Sky Beacon!
  const towerRings = [];
  [
    [10.5, 6.2, 0x38bdf8],
    [21.0, 5.8, 0xfacc15],
    [32.0, 5.2, 0xa855f7]
  ].forEach(([ry, rad, col]) => {
    const rMesh = new THREE.Mesh(
      new THREE.TorusGeometry(rad, 0.22, 8, 36),
      mat(col, { emissive: col, emissiveIntensity: 1.5 })
    );
    rMesh.rotation.x = Math.PI / 2;
    rMesh.position.set(0, ry, towerZ);
    group.add(rMesh);
    towerRings.push(rMesh);
  });

  const skyBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 2.2, 62, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
  );
  skyBeam.position.set(0, 31, towerZ);
  group.add(skyBeam);

  // Flanking Tower Forecourt Lamps & Chain Bollards
  [[-6.8, -37.2, Math.PI / 4], [6.8, -37.2, -Math.PI / 4]].forEach(([lx, lz, rot]) => {
    placeModel(group, 'Road_Lamp.glb', { x: lx, y: 0.24, z: lz, rotY: rot, targetHeight: 5.2, castShadow: false });
    const pl = new THREE.PointLight(0xfde047, 1.4, 24, 1.4);
    pl.position.set(lx, 5.0, lz);
    lampLights.push(pl);
    group.add(pl);
  });
  [[-5.2, -35.0], [5.2, -35.0], [-7.6, -39.5], [7.6, -39.5]].forEach(([bx, bz]) => {
    placeModel(group, 'Chain_Bollard.glb', { x: bx, y: 0.24, z: bz, targetHeight: 1.0, castShadow: false });
  });

  // Grand Tower Front Entrance Doorway Trigger Pad right in front of the 42m Tower!
  const towerGate = makeStationPad(0xfacc15, '🗼 หอคอยไรเดอร์ 12 ชั้น • กดเข้า!', true);
  towerGate.group.position.set(0, 0.24, -37.6);
  group.add(towerGate.group);
  stations.push({ id: 'enter_tower', label: 'เข้าท้าทาย หอคอยไรเดอร์ 12 ชั้น!', icon: '🗼', x: 0, z: -37.6, r: 3.4, action: 'towerModal', mesh: towerGate });

  return {
    group,
    halfSize: half,
    obstacles,
    boxObstacles,
    occluders,
    stations,
    buildings: [],
    lampLights,
    winMats,
    packSpawns,
    getGroundY(x, z) {
      return Math.hypot(x, z + 41.5) <= 11.5 ? 0.24 : 0.02;
    },
    updateWorld(t) {
      for (const st of stations) {
        if (st.mesh?.label) st.mesh.label.position.y = 3.15 + Math.sin(t * 2.5 + st.x) * 0.12;
      }
      towerRings.forEach((tr, idx) => {
        tr.rotation.z = t * (idx % 2 === 0 ? 0.55 : -0.45);
        tr.position.y = [10.5, 21.0, 32.0][idx] + Math.sin(t * 2 + idx) * 0.35;
      });
      return null;
    }
  };
}
