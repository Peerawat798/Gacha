import * as THREE from 'three';
import { WORLD_HALF } from './data.js';
import { buildTokyoMetropolis } from './tokyoHub.js';

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.65,
    metalness: opts.metalness ?? 0.12,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0
  });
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

function makeStationPad(color) {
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

  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(1.35, 0.18, 10, 24, Math.PI),
    mat(0xa855f7, { emissive: 0x9333ea, emissiveIntensity: 0.9, metalness: 0.5 })
  );
  arch.position.y = 1.3;
  arch.castShadow = true;
  g.add(arch);

  return { group: g, glowRing, prop: arch };
}

export function buildZoneWorld(zone) {
  if (zone.id === 'tokyo') {
    return buildTokyoMetropolis();
  }

  const group = new THREE.Group();
  const obstacles = [];
  const boxObstacles = [];
  const stations = [];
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

  const borderFrame = new THREE.Mesh(
    new THREE.RingGeometry(WORLD_HALF * 1.38, WORLD_HALF * 1.44, 4),
    new THREE.MeshBasicMaterial({ color: zone.accentColor, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
  );
  borderFrame.rotation.x = -Math.PI / 2;
  borderFrame.rotation.z = Math.PI / 4;
  borderFrame.position.y = 0.01;
  group.add(borderFrame);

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

  [[-14, -14], [14, -14], [-14, 14], [14, 14]].forEach(([x, z]) => {
    const lp = makeStreetLamp(lampLights);
    lp.position.set(x, 0, z);
    group.add(lp);
  });

  const ret = makeStationPad(0x38bdf8);
  ret.group.position.set(0, 0, 14);
  group.add(ret.group);
  stations.push({ id: 'warp', label: 'กลับเมืองโตเกียว / เลือกด่าน', icon: '🗼', x: 0, z: 14, r: 2.3, action: 'stageModal', mesh: ret });

  return {
    group,
    halfSize: WORLD_HALF,
    obstacles,
    boxObstacles,
    stations,
    buildings: [],
    lampLights,
    winMats,
    updateWorld: () => null
  };
}
