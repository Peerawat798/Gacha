import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { TEX_MANIFEST } from './texManifest.js';

const loader = new FBXLoader();
const texLoader = new THREE.TextureLoader();
const modelCache = new Map();
const texCache = new Map();
const glowMaterials = [];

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
  if (texCache.has(url)) return texCache.get(url);
  const t = texLoader.load(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = true;
  texCache.set(url, t);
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
      color: hex,
      emissive: hex,
      emissiveIntensity: 1.35,
      roughness: 0.25,
      metalness: 0.1
    });
    glowMaterials.push({ mat: nm, dayInt: 0.85, sunsetInt: 1.35, nightInt: 1.85 });
    return nm;
  }

  // 2. Genuine transparent glass panes (_Glass_glass / mat "glass")
  // (Keep Milk_Glass_Front_Machine body opaque per Setup_Props.lua!)
  const isMilkBody = meshName.startsWith('Milk_Glass_Front_Machine') && !meshName.includes('_Glass_glass');
  if (!isMilkBody && (meshName.includes('_Glass_glass') || cleanName(matName).toLowerCase() === 'glass')) {
    mesh.castShadow = false;
    return new THREE.MeshStandardMaterial({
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
    PLANT_PREFIXES.some(p => meshName.startsWith(p)) ||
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
        map: tex,
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.55,
        roughness: 0.45,
        metalness: 0.05
      });
      glowMaterials.push({ mat: gm, dayInt: 0.25, sunsetInt: 0.85, nightInt: 1.55 });
      return gm;
    }

    if (isPicture) {
      mesh.castShadow = false;
      const pm = new THREE.MeshStandardMaterial({
        map: tex,
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.28,
        roughness: 0.55,
        metalness: 0.05,
        alphaTest: 0.08
      });
      glowMaterials.push({ mat: pm, dayInt: 0.18, sunsetInt: 0.45, nightInt: 0.8 });
      return pm;
    }

    if (isPlant) {
      return new THREE.MeshStandardMaterial({
        map: tex,
        color: 0xffffff,
        roughness: 0.88,
        metalness: 0.0,
        side: THREE.DoubleSide,
        alphaTest: 0.12
      });
    }

    return new THREE.MeshStandardMaterial({
      map: tex,
      color: 0xffffff,
      roughness: isGlassTowerFacade ? 0.28 : 0.72,
      metalness: isGlassTowerFacade ? 0.28 : 0.08,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.08
    });
  }

  // Fallback: keep embedded map if FBXLoader parsed one (e.g. Greens_Palette on New Plants)
  if (origMat && origMat.map) {
    origMat.map.colorSpace = THREE.SRGBColorSpace;
    origMat.map.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map: origMat.map,
      color: 0xffffff,
      roughness: isPlant ? 0.88 : 0.72,
      metalness: isPlant ? 0.0 : 0.08,
      side: isPlant ? THREE.DoubleSide : THREE.FrontSide,
      alphaTest: isPlant ? 0.12 : 0.05
    });
  }

  if (origMat) {
    origMat.needsUpdate = true;
    return origMat;
  }
  return new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.75 });
}

export function updateAssetGlowForTime(timeOfDay) {
  for (const entry of glowMaterials) {
    entry.mat.emissiveIntensity =
      timeOfDay === 'night' ? entry.nightInt :
      timeOfDay === 'sunset' ? entry.sunsetInt :
      entry.dayInt;
  }
}

export function loadFBX(filename) {
  const url = `./models/${filename}`;
  if (modelCache.has(url)) return modelCache.get(url);

  const fallbackKey = filename.replace(/\.fbx$/i, '');

  const promise = new Promise((resolve, reject) => {
    loader.load(
      url,
      group => {
        const toRemove = [];
        group.traverse(obj => {
          // CRITICAL: Hide & strip Roblox Studio invisible collider boxes (Col_*)!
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
        // Detach Col_* colliders completely so Box3 measures pure visual bounds
        toRemove.forEach(o => { if (o.parent) o.parent.remove(o); });
        resolve(group);
      },
      undefined,
      err => {
        console.warn(`[FBXLoader] Failed to load ${filename}:`, err);
        reject(err);
      }
    );
  });

  modelCache.set(url, promise);
  return promise;
}

/**
 * Places a ground-aligned, normalized clone of an FBX model into `parent`.
 * Scales cleanly by `targetHeight` or `targetMaxDim` using only visible visual meshes.
 */
export function placeFBX(parent, filename, opts = {}) {
  const {
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    targetHeight = null,
    targetMaxDim = null,
    scaleMult = 1,
    placeholder = null
  } = opts;

  const anchor = new THREE.Group();
  anchor.position.set(x, y, z);
  anchor.rotation.y = rotY;
  parent.add(anchor);

  loadFBX(filename)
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
      anchor.add(clone);

      if (placeholder && placeholder.parent) {
        placeholder.parent.remove(placeholder);
      }
    })
    .catch(() => {});

  return anchor;
}
