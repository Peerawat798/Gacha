import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { TEX_MANIFEST } from './texManifest.js';

const loader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();

const modelCache = new Map();       // url -> Promise<THREE.Group>
const texCache = new Map();         // url -> THREE.Texture
const texPromiseCache = new Map();  // url -> Promise<void>

const baseGlowMaterials = [];       // glow mats belonging to cached template models
let instanceGlowMaterials = [];     // glow mats belonging to cloned occludable buildings in active world
let currentTimeOfDay = 'day';

// ============================================================
// ASSET LOAD BATCH TRACKER (Tracks every GLB + every WebP!)
// ============================================================
let batchActive = false;
let batchModelPromises = new Set();
let batchTexPromises = new Set();
let batchPlacePromises = [];
let batchProgressCb = null;

function emitBatchProgress() {
  if (!batchActive || !batchProgressCb) return;
  const totalModels = batchModelPromises.size;
  const totalTex = batchTexPromises.size;
  let doneModels = 0;
  let doneTex = 0;
  for (const p of batchModelPromises) if (p._done) doneModels++;
  for (const p of batchTexPromises) if (p._done) doneTex++;
  const total = Math.max(1, totalModels + totalTex);
  const done = doneModels + doneTex;
  const pct = Math.min(100, Math.round((done / total) * 100));
  batchProgressCb({ done, total, doneModels, totalModels, doneTex, totalTex, pct });
}

export function beginLoadBatch(onProgress) {
  batchActive = true;
  batchModelPromises = new Set();
  batchTexPromises = new Set();
  batchPlacePromises = [];
  batchProgressCb = onProgress || null;
  emitBatchProgress();
}

export function clearWorldAssetInstances() {
  instanceGlowMaterials = [];
}

export async function waitForLoadBatch(timeoutMs = 28000) {
  const start = performance.now();
  const settleLoop = async () => {
    while (true) {
      const mList = Array.from(batchModelPromises);
      const tList = Array.from(batchTexPromises);
      const pList = Array.from(batchPlacePromises);
      const allPending = [...mList, ...tList, ...pList];
      if (allPending.length === 0) break;
      await Promise.allSettled(allPending);
      // Check if newly resolved GLBs triggered any additional textures or placements
      if (
        batchModelPromises.size === mList.length &&
        batchTexPromises.size === tList.length &&
        batchPlacePromises.length === pList.length
      ) {
        break;
      }
      if (performance.now() - start > timeoutMs) break;
    }
  };

  await Promise.race([
    settleLoop(),
    new Promise(res => setTimeout(res, timeoutMs))
  ]);
  emitBatchProgress();
  batchActive = false;
}

const NEON_COLORS = {
  amber: 0xffb52e,
  red: 0xff2a1e,
  cyan: 0x38d8f0,
  green: 0x5cf07a,
  purple: 0xa24bff,
  white: 0xfff0cc,
  magenta: 0xc22c7c
};

const PLANT_PREFIXES = [
  'Tree_', 'Bush_', 'Hedge_', 'Plant_', 'Pot_', 'Fern', 'Vine_', 'Grass_', 'Bamboo_', 'Broadleaf'
];

function getTexture(url) {
  if (texCache.has(url)) {
    const existingPromise = texPromiseCache.get(url);
    if (batchActive && existingPromise) {
      batchTexPromises.add(existingPromise);
      emitBatchProgress();
    }
    return texCache.get(url);
  }

  let resolveTex;
  const p = new Promise(res => { resolveTex = res; });
  p._done = false;
  const finish = () => {
    if (p._done) return;
    p._done = true;
    emitBatchProgress();
    resolveTex();
  };

  const t = texLoader.load(
    url,
    () => finish(),
    undefined,
    () => finish()
  );
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = true;
  texCache.set(url, t);
  texPromiseCache.set(url, p);
  if (batchActive) {
    batchTexPromises.add(p);
    emitBatchProgress();
  }
  return t;
}

function cleanName(str) {
  if (!str) return '';
  return str.replace(/\.\d+$/, '').trim();
}

function lookupManifestTex(matName, meshName, fallbackKey) {
  const candidates = [cleanName(matName), cleanName(meshName), fallbackKey];
  for (const key of candidates) {
    if (key && TEX_MANIFEST[key]) return { key, url: TEX_MANIFEST[key] };
  }
  return null;
}

function applyTimeIntensity(entry, timeOfDay) {
  entry.mat.emissiveIntensity =
    timeOfDay === 'night' ? entry.nightInt :
    timeOfDay === 'sunset' ? entry.sunsetInt :
    entry.dayInt;
}

function tagGlowMeta(mat, dayInt, sunsetInt, nightInt, targetList = baseGlowMaterials) {
  const meta = { dayInt, sunsetInt, nightInt };
  mat.userData.glowMeta = meta;
  const entry = { mat, ...meta };
  targetList.push(entry);
  applyTimeIntensity(entry, currentTimeOfDay);
}

function buildMaterialForMesh(mesh, origMat, fallbackKey) {
  const meshName = mesh.name || '';
  const matName = origMat?.name || '';
  const combined = `${meshName} ${matName}`;

  // 1. Neon light meshes (_Neon_amber, _Neon_cyan, _Neon_white, etc.)
  const neonMatch = combined.match(/_Neon_([a-zA-Z]+)/);
  if (neonMatch || cleanName(matName).startsWith('g_')) {
    const colKey = neonMatch ? neonMatch[1].toLowerCase() : cleanName(matName).slice(2).toLowerCase();
    const hex = NEON_COLORS[colKey] || NEON_COLORS.white;
    mesh.castShadow = false;
    const nm = new THREE.MeshStandardMaterial({
      name: matName || meshName,
      color: hex,
      emissive: hex,
      emissiveIntensity: 1.35,
      roughness: 0.25,
      metalness: 0.1
    });
    tagGlowMeta(nm, 0.85, 1.35, 1.85);
    return nm;
  }

  // 2. Genuine transparent glass panes (_Glass_glass / mat "glass")
  // (Keep Milk_Glass_Front_Machine body opaque per Setup_Props.lua!)
  const isMilkBody = meshName.startsWith('Milk_Glass_Front_Machine') && !meshName.includes('_Glass_glass');
  if (!isMilkBody && (meshName.includes('_Glass_glass') || cleanName(matName).toLowerCase() === 'glass')) {
    mesh.castShadow = false;
    return new THREE.MeshStandardMaterial({
      name: matName || meshName,
      color: 0xa9c6cc,
      transparent: true,
      opacity: 0.26,
      roughness: 0.08,
      metalness: 0.15,
      depthWrite: false
    });
  }

  // 3. Exact texture lookup by Material Name -> Mesh Name -> File fallback
  const found = lookupManifestTex(matName, meshName, fallbackKey);
  const isPlant =
    cleanName(matName) === 'Greens_Palette' ||
    PLANT_PREFIXES.some(p => meshName.startsWith(p) || fallbackKey.startsWith(p)) ||
    meshName.endsWith('_Leaves');

  const isGlow = cleanName(matName).endsWith('_Glow') || meshName.endsWith('_Glow');
  const isPicture =
    cleanName(matName).includes('_Picture_') ||
    meshName.includes('_Picture_') ||
    cleanName(matName).endsWith('_Text') ||
    meshName.endsWith('_Text');

  const isGlassTowerFacade = /^Glass_(A|B|Crown|Step)/.test(cleanName(matName));

  if (found) {
    const tex = getTexture(found.url);
    if (isGlow) {
      mesh.castShadow = false;
      const gm = new THREE.MeshStandardMaterial({
        name: matName || meshName,
        map: tex,
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.55,
        roughness: 0.45,
        metalness: 0.05
      });
      tagGlowMeta(gm, 0.25, 0.85, 1.55);
      return gm;
    }

    if (isPicture) {
      mesh.castShadow = false;
      const pm = new THREE.MeshStandardMaterial({
        name: matName || meshName,
        map: tex,
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.28,
        roughness: 0.55,
        metalness: 0.05,
        alphaTest: 0.08
      });
      tagGlowMeta(pm, 0.18, 0.45, 0.8);
      return pm;
    }

    if (isPlant) {
      return new THREE.MeshStandardMaterial({
        name: matName || meshName,
        map: tex,
        color: 0xffffff,
        roughness: 0.88,
        metalness: 0.0,
        side: THREE.DoubleSide,
        alphaTest: 0.12
      });
    }

    return new THREE.MeshStandardMaterial({
      name: matName || meshName,
      map: tex,
      color: 0xffffff,
      roughness: isGlassTowerFacade ? 0.28 : 0.72,
      metalness: isGlassTowerFacade ? 0.28 : 0.08,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.08
    });
  }

  return new THREE.MeshStandardMaterial({
    name: matName || meshName,
    color: origMat?.color ? origMat.color.clone() : new THREE.Color(0x94a3b8),
    roughness: 0.75
  });
}

export function updateAssetGlowForTime(timeOfDay) {
  currentTimeOfDay = timeOfDay || 'day';
  for (const entry of baseGlowMaterials) applyTimeIntensity(entry, currentTimeOfDay);
  for (const entry of instanceGlowMaterials) applyTimeIntensity(entry, currentTimeOfDay);
}

export function loadModel(filename) {
  const glbName = filename.replace(/\.(fbx|glb)$/i, '.glb');
  const url = `./models/${glbName}`;
  if (modelCache.has(url)) {
    const cached = modelCache.get(url);
    if (batchActive) {
      batchModelPromises.add(cached);
      emitBatchProgress();
    }
    return cached;
  }

  const fallbackKey = glbName.replace(/\.glb$/i, '');

  const promise = new Promise((resolve, reject) => {
    loader.load(
      url,
      gltf => {
        const group = gltf.scene;
        const toRemove = [];
        group.traverse(obj => {
          if (obj.name && obj.name.startsWith('Col_')) {
            obj.visible = false;
            toRemove.push(obj);
            return;
          }
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (Array.isArray(obj.material)) {
              obj.material = obj.material.map(m => buildMaterialForMesh(obj, m, fallbackKey));
            } else {
              obj.material = buildMaterialForMesh(obj, obj.material, fallbackKey);
            }
          }
        });
        toRemove.forEach(o => { if (o.parent) o.parent.remove(o); });
        promise._done = true;
        emitBatchProgress();
        resolve(group);
      },
      undefined,
      err => {
        console.warn(`[GLTFLoader] Failed to load ${glbName}:`, err);
        promise._done = true;
        emitBatchProgress();
        reject(err);
      }
    );
  });
  promise._done = false;

  modelCache.set(url, promise);
  if (batchActive) {
    batchModelPromises.add(promise);
    emitBatchProgress();
  }
  return promise;
}

/**
 * Places a ground-aligned, normalized clone of a GLB model into `parent`.
 * When `occludable: true`, clones per-building materials (sharing GPU textures!)
 * so individual buildings fade cleanly to translucent when the Rider walks behind/near them.
 */
export function placeModel(parent, filename, opts = {}) {
  const {
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    targetHeight = null,
    targetMaxDim = null,
    scaleMult = 1,
    occludable = false,
    castShadow = true,
    onPlaced = null
  } = opts;

  const anchor = new THREE.Group();
  anchor.position.set(x, y, z);
  anchor.rotation.y = rotY;
  parent.add(anchor);

  const p = loadModel(filename)
    .then(src => {
      const clone = src.clone(true);
      clone.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(clone);
      if (box.isEmpty()) return;

      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      let s = 1;
      if (targetHeight && size.y > 0.0001) {
        s = targetHeight / size.y;
      } else if (targetMaxDim) {
        const m = Math.max(size.x, size.y, size.z, 0.0001);
        s = targetMaxDim / m;
      }
      s *= scaleMult;

      clone.scale.setScalar(s);
      clone.position.set(-center.x * s, -box.min.y * s, -center.z * s);

      if (!castShadow) {
        clone.traverse(o => { if (o.isMesh) o.castShadow = false; });
      }

      let uniqueMats = null;
      if (occludable) {
        const matMap = new Map();
        const cloneMat = m => {
          if (!m) return m;
          if (matMap.has(m)) return matMap.get(m);
          const cm = m.clone();
          cm.userData = {
            ...(m.userData || {}),
            origTransparent: cm.transparent,
            origOpacity: cm.opacity,
            origDepthWrite: cm.depthWrite
          };
          if (cm.userData.glowMeta) {
            const gm = cm.userData.glowMeta;
            const entry = { mat: cm, ...gm };
            instanceGlowMaterials.push(entry);
            applyTimeIntensity(entry, currentTimeOfDay);
          }
          matMap.set(m, cm);
          return cm;
        };
        clone.traverse(o => {
          if (o.isMesh) {
            if (Array.isArray(o.material)) {
              o.material = o.material.map(cloneMat);
            } else {
              o.material = cloneMat(o.material);
            }
          }
        });
        uniqueMats = Array.from(matMap.values());
      }

      anchor.add(clone);
      anchor.updateMatrixWorld(true);
      const worldBox = new THREE.Box3().setFromObject(anchor);

      if (onPlaced) {
        onPlaced({ anchor, clone, mats: uniqueMats, worldBox });
      }
    })
    .catch(() => {});

  if (batchActive) {
    batchPlacePromises.push(p);
  }
  return anchor;
}

// Backwards-compatible alias
export const placeFBX = placeModel;
