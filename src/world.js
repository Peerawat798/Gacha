import * as THREE from 'three';
import { WORLD_HALF } from './data.js';
import { buildTokyoMetropolis } from './tokyoHub.js';
import { placeModel } from './assetLoader.js';

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.65,
    metalness: opts.metalness ?? 0.12,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0
  });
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
  const occluders = [];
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

  // Use user's real 3D props inside combat stages too!
  const registerOcc = ({ anchor, mats, worldBox }) => {
    if (mats && mats.length) {
      occluders.push({ group: anchor, mats, worldBox, fade: 0 });
    }
  };

  const obsPositions = [
    [-8, -6], [8, -6], [-8, 6], [8, 6], [0, -1], [-12, 1], [12, 1]
  ];
  obsPositions.forEach(([x, z], idx) => {
    if (zone.id === 'shibuya') {
      const trees = ['Tree_Maple_Red.glb', 'Tree_Ginkgo_Gold.glb', 'Tree_Camphor.glb', 'Tree_Keyaki.glb'];
      placeModel(group, trees[idx % trees.length], {
        x, y: 0, z, rotY: idx * 1.1, targetHeight: 4.8, occludable: true, onPlaced: registerOcc
      });
      obstacles.push({ x, z, r: 1.15 });
    } else if (zone.id === 'bay') {
      if (idx % 3 === 0) {
        placeModel(group, 'Cargo_Container.glb', {
          x, y: 0, z, rotY: idx % 2 === 0 ? 0 : Math.PI / 2, targetHeight: 2.6, occludable: true, onPlaced: registerOcc
        });
        obstacles.push({ x, z, r: 1.8 });
      } else if (idx % 3 === 1) {
        placeModel(group, 'Tyre_Stack.glb', { x, y: 0, z, rotY: idx * 0.7, targetHeight: 1.5 });
        obstacles.push({ x, z, r: 1.1 });
      } else {
        placeModel(group, 'Cardboard_Boxes.glb', { x, y: 0, z, rotY: idx * 0.5, targetHeight: 1.4 });
        obstacles.push({ x, z, r: 1.1 });
      }
    } else if (zone.id === 'bridge') {
      if (idx % 2 === 0) {
        placeModel(group, 'Sandbag_Wall.glb', { x, y: 0, z, rotY: idx * 0.8, targetHeight: 1.35 });
        obstacles.push({ x, z, r: 1.35 });
      } else {
        placeModel(group, 'Tyre_Stack.glb', { x, y: 0, z, rotY: idx * 0.6, targetHeight: 1.55 });
        obstacles.push({ x, z, r: 1.15 });
      }
    } else {
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.15, 2.8, 8),
        mat(0x4338ca, { emissive: 0x312e81, emissiveIntensity: 0.45 })
      );
      pillar.position.set(x, 1.4, z);
      pillar.castShadow = true;
      group.add(pillar);
      obstacles.push({ x, z, r: 1.3 });
    }
  });

  // Real Tokyo Street Lamps at combat arena corners
  [[-14, -14, Math.PI / 4], [14, -14, -Math.PI / 4], [-14, 14, Math.PI * 0.75], [14, 14, -Math.PI * 0.75]].forEach(([x, z, rot]) => {
    placeModel(group, 'Road_Lamp.glb', { x, y: 0, z, rotY: rot, targetHeight: 4.6 });
    const light = new THREE.PointLight(0xffdf80, 0, 14, 1.5);
    light.position.set(x, 4.2, z);
    lampLights.push(light);
    group.add(light);
  });

  const ret = makeStationPad(0x38bdf8);
  ret.group.position.set(0, 0, 14);
  group.add(ret.group);
  stations.push({ id: 'warp', label: 'กลับเมืองโตเกียว / เลือกด่าน', icon: '🗼', x: 0, z: 14, r: 2.5, action: 'stageModal', mesh: ret });

  return {
    group,
    halfSize: WORLD_HALF,
    obstacles,
    boxObstacles,
    occluders,
    stations,
    buildings: [],
    lampLights,
    winMats,
    updateWorld: () => null
  };
}
