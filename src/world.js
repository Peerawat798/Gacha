import * as THREE from 'three';
import { WORLD_HALF } from './data.js';

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.65,
    metalness: opts.metalness ?? 0.12,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0
  });
}

function makeBuilding(w, h, d, color, winColor = 0xfef08a) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, { roughness: 0.55, metalness: 0.2 }));
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Glowing window strips on front face
  const winMat = new THREE.MeshStandardMaterial({
    color: winColor,
    emissive: winColor,
    emissiveIntensity: 0.45,
    roughness: 0.2
  });
  const rows = Math.max(2, Math.floor(h / 2.2));
  for (let r = 0; r < rows; r++) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.42, 0.08), winMat);
    strip.position.set(0, 1.5 + r * 2.1, d / 2 + 0.02);
    g.add(strip);
  }
  return { group: g, winMat };
}

function makeSakuraTree() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.6, 8), mat(0x5c4033));
  trunk.position.y = 0.8;
  trunk.castShadow = true;
  const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), mat(0xf9a8d4, { roughness: 0.8 }));
  crown.position.y = 2.1;
  crown.castShadow = true;
  g.add(trunk, crown);
  return g;
}

function makeTokyoTower() {
  const g = new THREE.Group();
  const red = mat(0xe11d48, { roughness: 0.4, metalness: 0.35 });
  const white = mat(0xf8fafc, { roughness: 0.4, metalness: 0.2 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 3.2, 6, 4), red);
  base.position.y = 3;
  base.rotation.y = Math.PI / 4;
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.3, 6, 4), white);
  mid.position.y = 9;
  mid.rotation.y = Math.PI / 4;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 2.6), white);
  deck.position.y = 6.2;
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.65, 9, 4), red);
  spire.position.y = 16.5;
  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 10, 8),
    mat(0xfbbf24, { emissive: 0xfbbf24, emissiveIntensity: 1.4 })
  );
  tip.position.y = 21.2;
  g.add(base, mid, deck, spire, tip);
  return g;
}

function makeStreetLamp(lampLights) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.4, 8), mat(0x1f2937, { metalness: 0.6 }));
  pole.position.y = 1.7;
  pole.castShadow = true;
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 8),
    mat(0xfef08a, { emissive: 0xfef08a, emissiveIntensity: 0.9 })
  );
  bulb.position.y = 3.5;
  const light = new THREE.PointLight(0xffdf80, 0, 12, 1.6);
  light.position.set(0, 3.4, 0);
  lampLights.push(light);
  g.add(pole, bulb, light);
  return g;
}

function makeStationPad(color, iconType) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.9, 0.16, 20),
    mat(color, { emissive: color, emissiveIntensity: 0.35, roughness: 0.3 })
  );
  ring.position.y = 0.08;
  ring.receiveShadow = true;
  g.add(ring);

  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.08, 8, 28),
    mat(color, { emissive: color, emissiveIntensity: 1.1 })
  );
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = 0.24;
  g.add(glowRing);

  // Distinctive landmark prop per station
  let prop;
  if (iconType === 'warp') {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.18, 10, 24, Math.PI),
      mat(0xa855f7, { emissive: 0x9333ea, emissiveIntensity: 0.9, metalness: 0.5 })
    );
    arch.position.y = 1.3;
    prop = arch;
  } else if (iconType === 'craft') {
    prop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.0), mat(0xf59e0b, { roughness: 0.4, metalness: 0.4 }));
    prop.position.y = 0.55;
  } else if (iconType === 'gacha') {
    prop = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 2.2, 14), mat(0x0ea5e9, { emissive: 0x0284c7, emissiveIntensity: 0.45, metalness: 0.5 }));
    prop.position.y = 1.15;
  } else {
    prop = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), mat(color, { emissive: color, emissiveIntensity: 0.8 }));
    prop.position.y = 1.25;
  }
  prop.castShadow = true;
  g.add(prop);

  return { group: g, glowRing, prop };
}

export function buildZoneWorld(zone) {
  const group = new THREE.Group();
  const obstacles = []; // { x, z, r }
  const stations = [];  // { id, label, icon, x, z, r, tab, mesh }
  const lampLights = [];
  const winMats = [];

  // Main Ground Plane
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(WORLD_HALF * 2 + 4, 0.6, WORLD_HALF * 2 + 4),
    mat(zone.groundColor, { roughness: 0.88 })
  );
  ground.position.y = -0.3;
  ground.receiveShadow = true;
  group.add(ground);

  // Subtle decorative grid floor border
  const borderFrame = new THREE.Mesh(
    new THREE.RingGeometry(WORLD_HALF * 1.38, WORLD_HALF * 1.44, 4),
    new THREE.MeshBasicMaterial({ color: zone.accentColor, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
  );
  borderFrame.rotation.x = -Math.PI / 2;
  borderFrame.rotation.z = Math.PI / 4;
  borderFrame.position.y = 0.01;
  group.add(borderFrame);

  if (zone.id === 'tokyo') {
    // === TOKYO CENTER HUB ===
    // Asphalt roads forming a cross intersection
    const roadMat = mat(0x1f2937, { roughness: 0.92 });
    const roadH = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_HALF * 2, 5.4), roadMat);
    roadH.rotation.x = -Math.PI / 2;
    roadH.position.y = 0.015;
    roadH.receiveShadow = true;
    const roadV = new THREE.Mesh(new THREE.PlaneGeometry(5.4, WORLD_HALF * 2), roadMat);
    roadV.rotation.x = -Math.PI / 2;
    roadV.position.y = 0.016;
    roadV.receiveShadow = true;
    group.add(roadH, roadV);

    // Iconic Shibuya-style Crosswalk stripes
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    for (let i = -2; i <= 2; i++) {
      const s1 = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 2.2), stripeMat);
      s1.rotation.x = -Math.PI / 2;
      s1.position.set(i * 1.0, 0.025, 4.1);
      const s2 = s1.clone();
      s2.position.z = -4.1;
      group.add(s1, s2);
    }

    // Background Tokyo Skyline Buildings (outside playable border!)
    const bConfigs = [
      [-15, -21, 7, 13, 6, 0x334155, 0xfef08a],
      [-6, -22, 6, 17, 6, 0x1e293b, 0x38bdf8],
      [6, -22, 6, 15, 6, 0x3f3f46, 0xf472b6],
      [15, -21, 7, 12, 6, 0x1f2937, 0xfde047],
      [-22, -8, 6, 11, 8, 0x334155, 0x67e8f9],
      [22, -8, 6, 10, 8, 0x312e81, 0xfbbf24]
    ];
    bConfigs.forEach(([x, z, w, h, d, col, win]) => {
      const b = makeBuilding(w, h, d, col, win);
      b.group.position.set(x, 0, z);
      winMats.push(b.winMat);
      group.add(b.group);
    });

    // Tokyo Tower Landmark behind the Warp Gate!
    const tower = makeTokyoTower();
    tower.position.set(0, 0, -25);
    group.add(tower);

    // Sakura Trees & Street Lamps
    [[-10, 10], [10, 10], [-11, -10], [11, -10]].forEach(([x, z]) => {
      const t = makeSakuraTree();
      t.position.set(x, 0, z);
      group.add(t);
      obstacles.push({ x, z, r: 0.9 });
    });
    [[-4.2, 4.2], [4.2, 4.2], [-4.2, -4.2], [4.2, -4.2]].forEach(([x, z]) => {
      const lp = makeStreetLamp(lampLights);
      lp.position.set(x, 0, z);
      group.add(lp);
    });

    // Interactive Hub Stations!
    const stDefs = [
      { id: 'warp', label: 'ประตูวาร์ป (เลือกด่าน)', icon: '🌀', x: 0, z: -8.5, color: 0xa855f7, action: 'stageModal' },
      { id: 'craft', label: 'โต๊ะคราฟต์ไอเทม/เข็มขัด', icon: '🛠️', x: -8.5, z: -1.5, color: 0xf59e0b, tab: 'craft' },
      { id: 'gacha', label: 'ตู้กาชาอีเว้น (สายฟรี)', icon: '🎰', x: 8.5, z: -1.5, color: 0x0ea5e9, tab: 'gacha' },
      { id: 'heal', label: 'จุดพักฟื้น HP/SP เต็ม', icon: '💚', x: 0, z: 8.5, color: 0x10b981, action: 'heal' }
    ];
    for (const def of stDefs) {
      const pad = makeStationPad(def.color, def.id);
      pad.group.position.set(def.x, 0, def.z);
      group.add(pad.group);
      stations.push({ ...def, r: 2.3, mesh: pad });
    }
  } else {
    // === COMBAT STAGE ZONES ===
    // Solid Obstacles for dodging enemy projectiles & tactical Top-Down play!
    const obsPositions = [
      [-8, -6], [8, -6], [-8, 6], [8, 6], [0, -1], [-12, 1], [12, 1]
    ];
    obsPositions.forEach(([x, z], idx) => {
      let mesh;
      if (zone.id === 'shibuya') {
        mesh = makeSakuraTree();
      } else if (zone.id === 'bay') {
        const col = idx % 2 === 0 ? 0xb45309 : 0x0369a1;
        mesh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 1.8), mat(col, { roughness: 0.6 }));
        mesh.position.y = 0.9;
        mesh.castShadow = true;
      } else if (zone.id === 'bridge') {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.2, 2.0), mat(0x475569, { metalness: 0.4 }));
        mesh.position.y = 1.1;
        mesh.castShadow = true;
      } else {
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 2.6, 8), mat(0x4338ca, { emissive: 0x312e81, emissiveIntensity: 0.4 }));
        mesh.position.y = 1.3;
        mesh.castShadow = true;
      }
      mesh.position.x = x;
      mesh.position.z = z;
      group.add(mesh);
      obstacles.push({ x, z, r: 1.3 });
    });

    // Edge lamps for night atmosphere
    [[-14, -14], [14, -14], [-14, 14], [14, 14]].forEach(([x, z]) => {
      const lp = makeStreetLamp(lampLights);
      lp.position.set(x, 0, z);
      group.add(lp);
    });

    // Return-to-Tokyo Warp Pad at South edge
    const ret = makeStationPad(0x38bdf8, 'warp');
    ret.group.position.set(0, 0, 14);
    group.add(ret.group);
    stations.push({ id: 'warp', label: 'กลับเมืองโตเกียว / เลือกด่าน', icon: '🗼', x: 0, z: 14, r: 2.3, action: 'stageModal', mesh: ret });
  }

  return { group, obstacles, stations, lampLights, winMats };
}
