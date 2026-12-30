import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

const loader = new FBXLoader();
const texLoader = new THREE.TextureLoader();
const modelCache = new Map();
const texCache = new Map();

// Models whose Blender/Roblox PBR baseColor is paired with our lightweight 512px WebP atlas
const ALBEDO_OVERRIDES = {
  'Capsule_Machines.fbx': './models/tex/Capsule_Machines.webp',
  'Card_Battle_Arcade.fbx': './models/tex/Card_Battle_Arcade.webp',
  'Movie_Poster_Board.fbx': './models/tex/Movie_Poster_Board.webp',
  'Rider_Cafe_Set.fbx': './models/tex/Rider_Cafe_Set.webp',
  'Phone_Booth.fbx': './models/tex/Phone_Booth.webp',
  'Street_Drink_Machine.fbx': './models/tex/Street_Drink_Machine.webp',
  'Road_Lamp.fbx': './models/tex/Road_Lamp.webp',
  'Road_Fence_Straight.fbx': './models/tex/Road_Fence_Straight.webp',
  'Chain_Bollard.fbx': './models/tex/Chain_Bollard.webp',
  '01_Conbini_Whole.fbx': './models/tex/01_Conbini_Whole.webp',
  '02_Ramen_Whole.fbx': './models/tex/02_Ramen_Whole.webp'
};

function getTex(url) {
  if (texCache.has(url)) return texCache.get(url);
  const t = texLoader.load(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = true;
  texCache.set(url, t);
  return t;
}

function fixMaterial(m, fallbackTex = null) {
  if (!m) return m;
  if (m.map) {
    m.map.colorSpace = THREE.SRGBColorSpace;
    m.map.needsUpdate = true;
    if (m.color) m.color.setHex(0xffffff);
    if (m.isMeshPhongMaterial) {
      m.shininess = Math.min(m.shininess ?? 24, 28);
      if (m.specular) m.specular.multiplyScalar(0.25);
    }
    if (!(m.transparent && m.opacity < 0.99 && m.opacity > 0.15) && m.alphaTest === 0) {
      m.alphaTest = 0.05;
    }
    m.needsUpdate = true;
    return m;
  }

  // If FBXLoader did not bind a diffuse texture (common with Blender PBR exports),
  // apply the crisp paired WebP albedo atlas!
  if (fallbackTex) {
    return new THREE.MeshStandardMaterial({
      map: fallbackTex,
      emissive: 0xffffff,
      emissiveMap: fallbackTex,
      emissiveIntensity: 0.24,
      roughness: 0.48,
      metalness: 0.12
    });
  }

  m.needsUpdate = true;
  return m;
}

/**
 * Loads and caches a raw FBX model from ./models/<filename>
 */
export function loadFBX(filename) {
  const url = `./models/${filename}`;
  if (modelCache.has(url)) return modelCache.get(url);

  const albedoUrl = ALBEDO_OVERRIDES[filename];
  const fallbackTex = albedoUrl ? getTex(albedoUrl) : null;

  const promise = new Promise((resolve, reject) => {
    loader.load(
      url,
      group => {
        group.traverse(obj => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (Array.isArray(obj.material)) {
              obj.material = obj.material.map(m => fixMaterial(m, fallbackTex));
            } else {
              obj.material = fixMaterial(obj.material, fallbackTex);
            }
          }
        });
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
 * Async helper: places a normalized, ground-aligned clone of an FBX model into `parent`.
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
