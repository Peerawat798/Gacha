import * as THREE from 'three';

/**
 * High-impact Anime / Stylized 3D Sword Slash & Impact VFX Engine
 * Faithfully recreates all 3 reference VFX stages:
 *  - Stage 1 (Photo 1): Multi-layered blazing pure-white crescent ribbons + vivid fiery orange-amber
 *    outer sweep + thin concentric inner/outer wind-cut arcs + smoky radial air wash + flying fiery sparks.
 *  - Stage 2 (Photo 2): Blinding pure-white jagged anime impact crown wall erupting upward +
 *    long asymmetric razor-sharp white radial starburst rays (zero dynamic PointLights -> zero shader stutter!).
 *  - Stage 3 (Photo 3): Crisp lingering razor-thin white arcs + explosive directional shower of long
 *    glowing fiery orange-gold spark streaks & bright embers.
 */

let cache = null;
const activeSlashes = [];
const activeCrowns = [];
const activeSparks = [];
const MAX_SPARKS = 200;

// ============================================================
// PROCEDURAL HIGH-RES ANIME VFX TEXTURES (BUILT ONCE, REUSED)
// ============================================================

function makeSlashArcTexture({ fiery = false, thin = false, vividBase = false } = {}) {
  const W = 512;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  const img = ctx.createImageData(W, H);
  const data = img.data;

  const streakFreq = thin ? 14 : 24;
  for (let y = 0; y < H; y++) {
    // v = 0 (inner edge) to v = 1 (outer cutting blade edge)
    const v = 1 - y / (H - 1);
    const streak1 = 0.5 + 0.5 * Math.sin(v * Math.PI * streakFreq + 1.1);
    const streak2 = 0.5 + 0.5 * Math.sin(v * Math.PI * (streakFreq * 0.57) + 2.5);
    const wisps = 0.42 + 0.58 * (streak1 * 0.62 + streak2 * 0.38);

    for (let x = 0; x < W; x++) {
      const u = x / (W - 1); // 0 = sharp tail, 1 = sharp leading blade tip

      // Asymmetric katana-sweep taper: needle tail -> lush crescent body -> razor curved tip
      let uEnv;
      if (u < 0.76) {
        uEnv = Math.pow(u / 0.76, thin ? 1.25 : 1.05);
      } else {
        uEnv = Math.pow(Math.max(0, (1 - u) / 0.24), 0.68);
      }
      if (uEnv <= 0.002) continue;

      const bandWidth = (thin ? 0.24 : fiery ? 0.64 : 0.78) * (0.14 + 0.86 * uEnv);
      const outerEdge = 0.96 - (1 - uEnv) * (thin ? 0.05 : 0.08);
      const innerEdge = Math.max(0.0, outerEdge - bandWidth);

      if (v < innerEdge || v > outerEdge + 0.04) continue;

      const localV = (v - innerEdge) / Math.max(0.001, outerEdge - innerEdge);

      let alpha = 0;
      if (v > outerEdge) {
        const outDist = (v - outerEdge) / 0.04;
        alpha = Math.pow(Math.max(0, 1 - outDist), 2.1) * 0.78 * uEnv;
      } else {
        const coreEdge = Math.pow(Math.max(0, localV), thin ? 2.2 : 1.65);
        const razorRidge = Math.exp(-Math.pow((localV - 0.89) / (thin ? 0.14 : 0.17), 2));
        const innerStreaks = Math.pow(Math.max(0, localV), 0.8) * wisps * (0.55 + 0.45 * (0.5 + 0.5 * Math.sin(u * Math.PI * 6 + v * 11)));
        alpha = Math.min(1, (coreEdge * 0.86 + razorRidge * 1.0 + (thin ? 0 : innerStreaks * 0.5)) * uEnv);
      }

      if (!fiery && u < 0.48) {
        alpha *= 0.76 + 0.24 * Math.sin(v * 34 + u * 16);
      }

      alpha = Math.max(0, Math.min(1, alpha));
      if (alpha <= 0.004) continue;

      const idx = (y * W + x) * 4;
      if (fiery) {
        // Vivid fiery orange-amber (Photo-1 unmistakable glowing flame-orange sweep!)
        const hot = Math.pow(Math.max(0, Math.min(1, localV)), 3.2) * uEnv;
        if (vividBase) {
          // Deep rich saturated flame-orange for NormalBlending backing (pops even in bright daylight!)
          data[idx] = 255;
          data[idx + 1] = Math.min(255, Math.round(78 + hot * 115));
          data[idx + 2] = Math.min(255, Math.round(8 + Math.pow(hot, 2.6) * 65));
          data[idx + 3] = Math.round(alpha * 235);
        } else {
          // Luminous golden-orange additive energy core
          data[idx] = 255;
          data[idx + 1] = Math.min(255, Math.round(108 + hot * 130));
          data[idx + 2] = Math.min(255, Math.round(16 + Math.pow(hot, 2.4) * 140));
          data[idx + 3] = Math.round(alpha * 255);
        }
      } else {
        // Blinding pure-white anime blade slash
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = Math.round(alpha * 255);
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeWindSwirlTexture() {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  const cx = S / 2;
  const cy = S / 2;

  const baseGrad = ctx.createRadialGradient(cx, cy, S * 0.1, cx, cy, S * 0.49);
  baseGrad.addColorStop(0.0, 'rgba(225,234,245,0.0)');
  baseGrad.addColorStop(0.35, 'rgba(220,232,246,0.22)');
  baseGrad.addColorStop(0.72, 'rgba(245,250,255,0.28)');
  baseGrad.addColorStop(0.92, 'rgba(200,214,230,0.08)');
  baseGrad.addColorStop(1.0, 'rgba(200,214,230,0.0)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, S, S);

  for (let i = 0; i < 22; i++) {
    const r = S * (0.16 + (i / 22) * 0.30);
    const a0 = (i * 1.18) % (Math.PI * 2);
    const span = 1.5 + (i % 4) * 0.75;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.32)' : 'rgba(205,218,232,0.18)';
    ctx.lineWidth = 1.6 + (i % 3) * 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a0 + span);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Photo-2 Signature: Blinding pure-white jagged anime impact crown wall!
 * Uses Safari/iOS-safe shadowBlur glow (no ctx.filter issues!) for razor-sharp white spikes.
 */
function makeImpactCrownTexture() {
  const W = 512;
  const H = 512;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  // Intense blinding white radial glow core behind the jagged crown
  const glow = ctx.createRadialGradient(W * 0.5, H * 0.70, 14, W * 0.5, H * 0.60, W * 0.47);
  glow.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  glow.addColorStop(0.42, 'rgba(255,255,255,0.72)');
  glow.addColorStop(0.74, 'rgba(240,248,255,0.22)');
  glow.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const traceCrown = () => {
    ctx.beginPath();
    ctx.moveTo(W * 0.03, H * 0.84);
    // Tall dramatic asymmetric razor anime spikes shooting skyward (exact Photo-2 silhouette!)
    const topPts = [
      [0.08, 0.36], [0.15, 0.54], [0.14, 0.16], [0.22, 0.45],
      [0.25, 0.08], [0.31, 0.39], [0.35, 0.21], [0.40, 0.40],
      [0.45, 0.02], [0.52, 0.33], [0.57, 0.12], [0.63, 0.38],
      [0.70, 0.05], [0.75, 0.41], [0.82, 0.18], [0.86, 0.49],
      [0.96, 0.32], [0.93, 0.79]
    ];
    for (const [px, py] of topPts) ctx.lineTo(W * px, H * py);

    // Jagged spiky bottom tear teeth along the base (exact Photo-2 detail!)
    const botPts = [
      [0.87, 0.96], [0.81, 0.81], [0.74, 0.98], [0.67, 0.83],
      [0.58, 0.99], [0.49, 0.83], [0.40, 0.98], [0.31, 0.82],
      [0.22, 0.96], [0.14, 0.81]
    ];
    for (const [px, py] of botPts) ctx.lineTo(W * px, H * py);
    ctx.closePath();
  };

  // Multi-pass Safari-safe shadowBlur bloom + crisp solid blinding white crown
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(255,255,255,0.95)';
  ctx.shadowBlur = 28;
  traceCrown();
  ctx.fill();
  ctx.shadowBlur = 12;
  traceCrown();
  ctx.fill();
  ctx.shadowBlur = 0;
  traceCrown();
  ctx.fill();
  ctx.restore();

  // Subtle internal sketchy anime energy cracks near core (like Photo-2 center texture)
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.strokeStyle = 'rgba(195,208,224,0.38)';
  ctx.lineWidth = 3.5;
  for (let i = 0; i < 10; i++) {
    const sx = W * (0.30 + i * 0.044);
    ctx.beginPath();
    ctx.moveTo(sx, H * 0.80);
    ctx.lineTo(sx + (i % 2 === 0 ? -20 : 22), H * (0.52 + (i % 3) * 0.07));
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Photo-2 Signature Part 2: Long Asymmetric Razor-Sharp Diagonal White Starburst Rays!
 */
function makeStarburstTexture() {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  const cx = S / 2;
  const cy = S / 2;

  const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, S * 0.44);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.36, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.25)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  // Asymmetric extra-long razor-sharp impact spikes stabbing far outward!
  const spikes = [
    [0.22, 0.49, 0.095],
    [0.78, 0.36, 0.062],
    [1.42, 0.46, 0.078],
    [2.12, 0.495, 0.092],
    [2.72, 0.33, 0.058],
    [3.42, 0.49, 0.095],
    [4.12, 0.36, 0.065],
    [4.75, 0.46, 0.078],
    [5.42, 0.495, 0.095],
    [5.94, 0.34, 0.058]
  ];

  const drawSpikes = (shadowBlur) => {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(255,255,255,0.95)';
    ctx.shadowBlur = shadowBlur;
    for (const [ang, lenFrac, halfWFrac] of spikes) {
      const len = S * lenFrac;
      const hw = S * halfWFrac;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, -hw);
      ctx.lineTo(len, 0);
      ctx.lineTo(0, hw);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };

  drawSpikes(20);
  drawSpikes(0);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Photo-1 & Photo-3 Signature: Bold blazing elongated fiery orange-gold spark lance!
 */
function makeSparkStreakTexture(vivid = false) {
  const W = 128;
  const H = 64;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  // Bold vivid fiery orange aura
  const g1 = ctx.createRadialGradient(W * 0.54, H * 0.5, 2, W * 0.54, H * 0.5, W * 0.48);
  if (vivid) {
    g1.addColorStop(0.0, 'rgba(255,245,190,1.0)');
    g1.addColorStop(0.32, 'rgba(255,148,28,0.98)');
    g1.addColorStop(0.68, 'rgba(255,74,0,0.82)');
    g1.addColorStop(1.0, 'rgba(220,38,0,0.0)');
  } else {
    g1.addColorStop(0.0, 'rgba(255,255,240,1.0)');
    g1.addColorStop(0.28, 'rgba(255,196,74,0.98)');
    g1.addColorStop(0.62, 'rgba(255,104,14,0.78)');
    g1.addColorStop(1.0, 'rgba(255,48,0,0.0)');
  }

  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  ctx.scale(1.0, 0.34);
  ctx.translate(-W * 0.5, -H * 0.5);
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Blinding hot needle lance core
  const g2 = ctx.createLinearGradient(W * 0.04, H * 0.5, W * 0.96, H * 0.5);
  g2.addColorStop(0.0, 'rgba(255,110,16,0.0)');
  g2.addColorStop(0.40, 'rgba(255,240,185,0.98)');
  g2.addColorStop(0.76, 'rgba(255,255,255,1.0)');
  g2.addColorStop(1.0, 'rgba(255,175,45,0.0)');
  ctx.fillStyle = g2;
  ctx.beginPath();
  ctx.moveTo(W * 0.03, H * 0.5);
  ctx.lineTo(W * 0.60, H * 0.30);
  ctx.lineTo(W * 0.97, H * 0.5);
  ctx.lineTo(W * 0.60, H * 0.70);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================
// CUSTOM CURVED 3D SLASH RIBBON GEOMETRY (SMOOTH UV ARC)
// ============================================================

function createArcRibbonGeo(innerR, outerR, arcSpan, segs = 46, cupY = 0.16) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = -arcSpan * 0.5 + u * arcSpan;
    const c = Math.cos(ang);
    const s = Math.sin(ang);

    const waveY = Math.sin(u * Math.PI) * cupY;

    // -sin(ang) aligns increasing U counter-clockwise matching Three.js +rotation.y!
    positions.push(c * innerR, -waveY * 0.35, -s * innerR);
    uvs.push(u, 0);

    positions.push(c * outerR, waveY, -s * outerR);
    uvs.push(u, 1);

    if (i < segs) {
      const a = i * 2;
      const b = a + 1;
      const d = a + 2;
      const e = a + 3;
      indices.push(a, b, d, b, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSparkQuadGeo() {
  const positions = [
    -0.16, 0, -0.5,   0.16, 0, -0.5,   0.16, 0, 0.5,   -0.16, 0, 0.5,
    0, -0.16, -0.5,   0, 0.16, -0.5,   0, 0.16, 0.5,   0, -0.16, 0.5
  ];
  const uvs = [
    0, 0,  0, 1,  1, 1,  1, 0,
    0, 0,  0, 1,  1, 1,  1, 0
  ];
  const indices = [
    0, 1, 2,  0, 2, 3,
    4, 5, 6,  4, 6, 7
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function getCache() {
  if (cache) return cache;
  cache = {
    texCore: makeSlashArcTexture({ fiery: false, thin: false }),
    texThin: makeSlashArcTexture({ fiery: false, thin: true }),
    texFieryAdd: makeSlashArcTexture({ fiery: true, thin: false, vividBase: false }),
    texFieryBase: makeSlashArcTexture({ fiery: true, thin: false, vividBase: true }),
    texSwirl: makeWindSwirlTexture(),
    texCrown: makeImpactCrownTexture(),
    texStar: makeStarburstTexture(),
    texSparkAdd: makeSparkStreakTexture(false),
    texSparkVivid: makeSparkStreakTexture(true),

    // Sweeping wide anime proportions (diameter ~7-8m around Chibi Rider just like Photo-1 & Photo-3!)
    geoCoreWide: createArcRibbonGeo(1.25, 3.65, Math.PI * 1.66, 48, 0.20),
    geoCoreFull: createArcRibbonGeo(1.35, 4.10, Math.PI * 1.94, 54, 0.26),
    geoFieryOuter: createArcRibbonGeo(2.25, 4.35, Math.PI * 1.56, 44, 0.14),
    geoThinOuter: createArcRibbonGeo(3.30, 4.45, Math.PI * 1.78, 46, 0.12),
    geoThinInner: createArcRibbonGeo(0.85, 1.85, Math.PI * 1.60, 38, 0.09),
    geoSwirlDisc: new THREE.PlaneGeometry(8.2, 8.2),

    // Bold Photo-2 Anime Impact Crown & Long Diagonal Starburst geometries!
    geoCrownPlane: new THREE.PlaneGeometry(5.2, 4.6),
    geoStarDisc: new THREE.PlaneGeometry(8.4, 8.4),
    geoSpark: createSparkQuadGeo()
  };
  return cache;
}

// ============================================================
// SPAWNERS: SLASH RIBBONS, IMPACT CROWN, FIERY SPARK STREAKS
// ============================================================

export function spawnAnimeSlash(fxGroup, {
  x,
  y = 0.92,
  z,
  yaw = 0,
  comboStep = 0,
  scale = 1.0,
  accentHex = 0xff7b1a,
  isUltimate = false
} = {}) {
  const c = getCache();
  const root = new THREE.Group();
  root.position.set(x, y, z);

  const dir = comboStep === 1 ? -1 : 1;
  const tiltX = isUltimate ? 0.06 : comboStep === 0 ? 0.16 : comboStep === 1 ? -0.18 : 0.09;
  const tiltZ = isUltimate ? -0.05 : comboStep === 0 ? -0.15 : comboStep === 1 ? 0.19 : -0.10;
  root.rotation.order = 'YXZ';
  root.rotation.set(tiltX, yaw, tiltZ);
  root.scale.setScalar(scale * 0.92);

  const mats = [];
  const makeMat = (map, { color = 0xffffff, opacity = 1.0, additive = true } = {}) => {
    const m = new THREE.MeshBasicMaterial({
      map,
      color,
      transparent: true,
      opacity,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    mats.push(m);
    return m;
  };

  const flipScaleX = dir;

  // 1. Translucent smoky radial whirlwind air wash underneath (NormalBlending)
  const swirlMat = makeMat(c.texSwirl, { color: 0xe2e8f0, opacity: 0.48, additive: false });
  const swirlMesh = new THREE.Mesh(c.geoSwirlDisc, swirlMat);
  swirlMesh.rotation.x = -Math.PI / 2;
  swirlMesh.position.y = -0.20;
  swirlMesh.renderOrder = 12;
  root.add(swirlMesh);

  // 2. Fiery Orange-Amber Outer Sweep (Paired NormalBlending rich orange + AdditiveBlending hot glow -> pops in daylight & night!)
  const fieryGroup = new THREE.Group();
  fieryGroup.position.set(-0.28 * dir, -0.05, 0.24);
  fieryGroup.rotation.y = -dir * 0.82; // Trails visibly around the back/outer arc just like Photo-1!

  const fieryBaseMat = makeMat(c.texFieryBase, { color: 0xffffff, opacity: 0.86, additive: false });
  const fieryBaseMesh = new THREE.Mesh(c.geoFieryOuter, fieryBaseMat);
  fieryBaseMesh.scale.x = flipScaleX;
  fieryBaseMesh.renderOrder = 13;
  fieryGroup.add(fieryBaseMesh);

  const fieryAddMat = makeMat(c.texFieryAdd, { color: 0xffffff, opacity: 0.95, additive: true });
  const fieryAddMesh = new THREE.Mesh(c.geoFieryOuter, fieryAddMat);
  fieryAddMesh.scale.set(flipScaleX * 1.02, 1.0, 1.02);
  fieryAddMesh.position.y = 0.02;
  fieryAddMesh.renderOrder = 14;
  fieryGroup.add(fieryAddMesh);
  root.add(fieryGroup);

  // 3. Main Blinding Pure-White Crescent Blade Core (Crisp NormalBlending white + Blinding Additive double-core!)
  const coreGeo = (comboStep === 2 || isUltimate) ? c.geoCoreFull : c.geoCoreWide;
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0.22 * dir, 0.02, -0.15);
  coreGroup.rotation.y = -dir * 1.35;

  const coreBaseMat = makeMat(c.texCore, { color: 0xffffff, opacity: 0.92, additive: false });
  const coreBaseMesh = new THREE.Mesh(coreGeo, coreBaseMat);
  coreBaseMesh.scale.x = flipScaleX;
  coreBaseMesh.renderOrder = 15;
  coreGroup.add(coreBaseMesh);

  const coreAddMat = makeMat(c.texCore, { color: 0xffffff, opacity: 1.0, additive: true });
  const coreAddMesh = new THREE.Mesh(coreGeo, coreAddMat);
  coreAddMesh.scale.set(flipScaleX * 1.03, 1.0, 1.03);
  coreAddMesh.position.y = 0.03;
  coreAddMesh.renderOrder = 16;
  coreGroup.add(coreAddMesh);
  root.add(coreGroup);

  // Optional Ultimate Driver Accent Aura Ring
  let ultAccentMesh = null;
  let ultAccentMat = null;
  if (isUltimate) {
    ultAccentMat = makeMat(c.texCore, { color: accentHex, opacity: 0.88, additive: true });
    ultAccentMesh = new THREE.Mesh(c.geoFieryOuter, ultAccentMat);
    ultAccentMesh.scale.set(flipScaleX * 1.18, 1.0, 1.18);
    ultAccentMesh.rotation.y = dir * 0.95;
    ultAccentMesh.position.y = 0.08;
    ultAccentMesh.renderOrder = 16;
    root.add(ultAccentMesh);
  }

  // 4. Outer Thin Crisp White Wind-Cut Arc (Lingers into Photo-3 after-slash ribbon!)
  const outerThinMat = makeMat(c.texThin, { color: 0xffffff, opacity: 0.94, additive: false });
  const outerThinMesh = new THREE.Mesh(c.geoThinOuter, outerThinMat);
  outerThinMesh.scale.x = flipScaleX;
  outerThinMesh.rotation.y = -dir * 0.25;
  outerThinMesh.position.set(0.16 * dir, 0.08, 0.18);
  outerThinMesh.renderOrder = 17;
  root.add(outerThinMesh);

  // 5. Inner Thin Crisp White Swirl Arc (Concentric inner ring from Photo-1 & Photo-3!)
  const innerThinMat = makeMat(c.texThin, { color: 0xffffff, opacity: 0.9, additive: false });
  const innerThinMesh = new THREE.Mesh(c.geoThinInner, innerThinMat);
  innerThinMesh.scale.x = flipScaleX;
  innerThinMesh.rotation.y = dir * 0.55;
  innerThinMesh.position.y = 0.0;
  innerThinMesh.renderOrder = 17;
  root.add(innerThinMesh);

  // 6. Extra Secondary Tilted Whirlwind Arc on Combo Finisher (Hit 3) / Ultimate!
  let extraArcMesh = null;
  let extraArcMat = null;
  if (comboStep === 2 || isUltimate) {
    extraArcMat = makeMat(c.texCore, { color: 0xffffff, opacity: 0.92, additive: true });
    extraArcMesh = new THREE.Mesh(c.geoCoreWide, extraArcMat);
    extraArcMesh.scale.set(-flipScaleX * 1.08, 1.0, 1.08);
    extraArcMesh.rotation.set(0.28, Math.PI * 0.85, -0.22);
    extraArcMesh.position.y = 0.22;
    extraArcMesh.renderOrder = 18;
    root.add(extraArcMesh);
  }

  fxGroup.add(root);

  const maxLife = isUltimate ? 0.62 : comboStep === 2 ? 0.50 : 0.42;
  activeSlashes.push({
    root,
    mats,
    swirlMesh,
    swirlMat,
    coreGroup,
    coreBaseMat,
    coreAddMat,
    fieryGroup,
    fieryBaseMat,
    fieryAddMat,
    ultAccentMesh,
    ultAccentMat,
    outerThinMesh,
    outerThinMat,
    innerThinMesh,
    innerThinMat,
    extraArcMesh,
    extraArcMat,
    dir,
    baseScale: scale,
    life: maxLife,
    maxLife
  });

  // Launch bold glowing fiery orange-gold spark streaks along the slash arc (Photo-1 & Photo-3!)
  const sparkCount = isUltimate ? 64 : comboStep === 2 ? 48 : 32;
  spawnArcSparks(fxGroup, {
    x,
    y: y + 0.08,
    z,
    yaw,
    dir,
    radius: 2.75 * scale,
    count: sparkCount,
    scale,
    intense: comboStep === 2 || isUltimate
  });
}

/**
 * Spawns the Photo-2 signature: Blinding Pure-White Jagged Anime Impact Crown & Long Starburst Rays!
 * Zero dynamic PointLights -> 100% stutter-free 60 FPS on iPad Safari & Chromium!
 */
export function spawnImpactCrown(fxGroup, {
  x,
  y = 0.35,
  z,
  scale = 1.0,
  sparkCount = 32
} = {}) {
  const c = getCache();
  const root = new THREE.Group();
  root.position.set(x, y, z);

  const mats = [];
  const makeCrownMat = (map, opacity = 1.0, additive = false) => {
    const m = new THREE.MeshBasicMaterial({
      map,
      color: 0xffffff,
      transparent: true,
      opacity,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    mats.push(m);
    return m;
  };

  // Layer A: Bold Crossed 3D Jagged Anime Crown Walls erupting upward (Photo-2 silhouette!)
  // Uses NormalBlending pure-white base + Additive glow bloom so jagged spikes pop blindingly in BOTH daylight and night!
  const crownMats = [];
  const angles = [
    [0.26, 0, 0, false, 1.0, 1.24, 1.28],             // Main camera-facing razor crown (solid white!)
    [0.26, 0.05, 0, true, 0.85, 1.32, 1.34],          // Additive blinding halo bloom over main crown
    [0.18, Math.PI * 0.34, 0.14, false, 0.92, 1.08, 1.12],  // Crossed right jagged wing
    [0.18, -Math.PI * 0.34, -0.14, false, 0.92, 1.08, 1.12], // Crossed left jagged wing
    [0.32, Math.PI * 0.5, 0, true, 0.82, 1.0, 1.06]          // Volumetric side depth
  ];
  for (const [rx, ry, rz, isAdd, op, sx, sy] of angles) {
    const m = makeCrownMat(c.texCrown, op, isAdd);
    crownMats.push({ m, baseOp: op });
    const plane = new THREE.Mesh(c.geoCrownPlane, m);
    plane.position.y = 1.65;
    plane.rotation.set(rx, ry + (Math.random() - 0.5) * 0.16, rz);
    plane.scale.set(sx, sy, 1);
    plane.renderOrder = isAdd ? 22 : 20;
    root.add(plane);
  }

  // Layer B: Long Asymmetric Diagonal Pure-White Radial Starburst Rays along the ground (Photo-2 rays!)
  const starBaseMat = makeCrownMat(c.texStar, 0.96, false);
  const starMesh = new THREE.Mesh(c.geoStarDisc, starBaseMat);
  starMesh.rotation.x = -Math.PI / 2 + 0.12;
  starMesh.rotation.z = Math.random() * Math.PI * 2;
  starMesh.position.y = 0.32;
  starMesh.renderOrder = 19;
  root.add(starMesh);

  // Layer C: Extra blinding additive starburst bloom tilted slightly toward camera!
  const starGlowMat = makeCrownMat(c.texStar, 0.95, true);
  const starGlowMesh = new THREE.Mesh(c.geoStarDisc, starGlowMat);
  starGlowMesh.rotation.x = -Math.PI / 2 + 0.24;
  starGlowMesh.rotation.z = starMesh.rotation.z + 0.58;
  starGlowMesh.scale.setScalar(0.86);
  starGlowMesh.position.y = 0.48;
  starGlowMesh.renderOrder = 21;
  root.add(starGlowMesh);

  // Immediately pop onto screen at 0.92x scale on frame 0 so the impact frame hits with instant shock!
  root.scale.setScalar(0.92 * scale);
  fxGroup.add(root);

  const maxLife = 0.38;
  activeCrowns.push({
    root,
    mats,
    crownMats,
    starBaseMat,
    starGlowMat,
    baseScale: scale,
    life: maxLife,
    maxLife
  });

  if (sparkCount > 0) {
    spawnRadialSparks(fxGroup, x, y + 0.6, z, sparkCount, scale * 1.15);
  }
}

/**
 * Spawns bold, velocity-aligned fiery orange-gold spark streaks along the slash arc (Photo-1 & Photo-3!)
 */
export function spawnArcSparks(fxGroup, {
  x,
  y,
  z,
  yaw = 0,
  dir = 1,
  radius = 2.75,
  count = 32,
  scale = 1.0,
  intense = false
} = {}) {
  const c = getCache();
  const frontAngle = Math.PI / 2 - yaw;

  for (let i = 0; i < count; i++) {
    if (activeSparks.length >= MAX_SPARKS) {
      const oldest = activeSparks.shift();
      if (oldest) {
        fxGroup.remove(oldest.mesh);
        oldest.mat.dispose();
      }
    }

    const isCluster = i < count * 0.58;
    const ang = isCluster
      ? frontAngle + (Math.random() - 0.5) * 2.0
      : Math.random() * Math.PI * 2;

    const r = radius * (0.42 + Math.random() * 0.72);
    const sx = x + Math.cos(ang) * r;
    const sz = z + Math.sin(ang) * r;
    const sy = y + (Math.random() - 0.25) * 0.9;

    // Tangential whip (CCW for dir=+1, CW for dir=-1) + outward burst velocity
    const tanX = Math.sin(ang) * dir;
    const tanZ = -Math.cos(ang) * dir;
    const radX = Math.cos(ang);
    const radZ = Math.sin(ang);

    const speed = (intense ? 10.5 : 8.0) + Math.random() * (intense ? 12.0 : 9.5);
    const vx = (tanX * 0.58 + radX * 0.82) * speed;
    const vz = (tanZ * 0.58 + radZ * 0.82) * speed;
    const vy = (1.2 + Math.random() * (intense ? 5.2 : 3.6)) * scale;

    const isLongStreak = Math.random() < 0.72;
    const useVividNormal = i % 2 === 0; // Half vivid NormalBlending (pops in daylight), half Additive (blazes at night!)
    const tint = useVividNormal
      ? (i % 4 === 0 ? 0xff9a2e : 0xff6b0a)
      : (i % 3 === 0 ? 0xffe08a : 0xff9929);

    const mat = new THREE.MeshBasicMaterial({
      map: useVividNormal ? c.texSparkVivid : c.texSparkAdd,
      color: tint,
      transparent: true,
      opacity: 1.0,
      blending: useVividNormal ? THREE.NormalBlending : THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const mesh = new THREE.Mesh(c.geoSpark, mat);
    mesh.position.set(sx, sy, sz);
    mesh.renderOrder = 23;
    const thickness = (isLongStreak ? (0.42 + Math.random() * 0.36) : (0.28 + Math.random() * 0.24)) * scale;
    const baseLen = (isLongStreak ? (0.85 + Math.random() * 1.05) : (0.24 + Math.random() * 0.26)) * scale;
    mesh.scale.set(thickness, thickness, baseLen);
    mesh.lookAt(sx + vx, sy + vy, sz + vz);
    fxGroup.add(mesh);

    const maxLife = 0.28 + Math.random() * (intense ? 0.36 : 0.28);
    activeSparks.push({
      mesh,
      mat,
      vx,
      vy,
      vz,
      thickness,
      baseLen,
      gravity: 6.5 + Math.random() * 4.5,
      drag: 0.91 + Math.random() * 0.04,
      life: maxLife,
      maxLife
    });
  }
}

/**
 * Spawns an explosive omnidirectional shower of bold fiery spark streaks at impact points!
 */
export function spawnRadialSparks(fxGroup, x, y, z, count = 22, scale = 1.0) {
  const c = getCache();
  for (let i = 0; i < count; i++) {
    if (activeSparks.length >= MAX_SPARKS) {
      const oldest = activeSparks.shift();
      if (oldest) {
        fxGroup.remove(oldest.mesh);
        oldest.mat.dispose();
      }
    }

    const ang = Math.random() * Math.PI * 2;
    const spd = (6.5 + Math.random() * 12.5) * scale;
    const vx = Math.cos(ang) * spd;
    const vz = Math.sin(ang) * spd;
    const vy = (2.4 + Math.random() * 6.8) * scale;

    const isStreak = Math.random() < 0.74;
    const useVividNormal = i % 2 === 0;
    const mat = new THREE.MeshBasicMaterial({
      map: useVividNormal ? c.texSparkVivid : c.texSparkAdd,
      color: useVividNormal ? (i % 4 === 0 ? 0xff9424 : 0xff6200) : (i % 3 === 0 ? 0xffe28c : 0xff8f20),
      transparent: true,
      opacity: 1.0,
      blending: useVividNormal ? THREE.NormalBlending : THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(c.geoSpark, mat);
    mesh.position.set(x, y, z);
    mesh.renderOrder = 23;
    const thickness = (isStreak ? 0.42 + Math.random() * 0.34 : 0.26 + Math.random() * 0.22) * scale;
    const baseLen = (isStreak ? 0.80 + Math.random() * 0.95 : 0.22 + Math.random() * 0.26) * scale;
    mesh.scale.set(thickness, thickness, baseLen);
    mesh.lookAt(x + vx, y + vy, z + vz);
    fxGroup.add(mesh);

    const maxLife = 0.26 + Math.random() * 0.30;
    activeSparks.push({
      mesh,
      mat,
      vx,
      vy,
      vz,
      thickness,
      baseLen,
      gravity: 9.0,
      drag: 0.90,
      life: maxLife,
      maxLife
    });
  }
}

// ============================================================
// PER-FRAME UPDATE & CLEANUP
// ============================================================

export function updateSlashVfx(fxGroup, dt) {
  // 1. Update Multi-Layer Sweeping Slashes (Photo-1 -> Photo-3!)
  for (let i = activeSlashes.length - 1; i >= 0; i--) {
    const s = activeSlashes[i];
    s.life -= dt;
    if (s.life <= 0) {
      fxGroup.remove(s.root);
      s.mats.forEach(m => m.dispose());
      activeSlashes.splice(i, 1);
      continue;
    }

    const p = 1 - s.life / s.maxLife;
    const whipSpd = (1 - p) * (1 - p) * 14.0 + 2.2;
    s.coreGroup.rotation.y += s.dir * whipSpd * dt;
    s.fieryGroup.rotation.y += s.dir * (whipSpd * 0.86) * dt;
    s.outerThinMesh.rotation.y += s.dir * (whipSpd * 0.94) * dt;
    s.innerThinMesh.rotation.y += s.dir * (whipSpd * 1.10) * dt;
    s.swirlMesh.rotation.z -= s.dir * (whipSpd * 0.45) * dt;

    if (s.ultAccentMesh) s.ultAccentMesh.rotation.y += s.dir * (whipSpd * 0.78) * dt;
    if (s.extraArcMesh) s.extraArcMesh.rotation.y -= s.dir * (whipSpd * 0.92) * dt;

    const sc = s.baseScale * (0.92 + Math.pow(p, 0.45) * 0.34);
    s.root.scale.setScalar(sc);

    // Phase-staggered fades: Thick white core -> vivid fiery trail -> crisp lingering Photo-3 thin white arcs!
    const coreFade = p < 0.12 ? (0.45 + 0.55 * (p / 0.12)) : Math.max(0, 1 - (p - 0.12) / 0.66);
    const fieryFade = p < 0.10 ? (0.5 + 0.5 * (p / 0.10)) : Math.max(0, 1 - (p - 0.10) / 0.78);
    const thinFade = p < 0.08 ? (0.55 + 0.45 * (p / 0.08)) : Math.max(0, Math.pow(1 - (p - 0.08) / 0.92, 1.12));
    const swirlFade = Math.max(0, (1 - p) * 0.48);

    s.coreBaseMat.opacity = coreFade * 0.94;
    s.coreAddMat.opacity = coreFade;
    s.fieryBaseMat.opacity = fieryFade * 0.86;
    s.fieryAddMat.opacity = fieryFade * 0.95;
    s.outerThinMat.opacity = thinFade * 0.94;
    s.innerThinMat.opacity = thinFade * 0.90;
    s.swirlMat.opacity = swirlFade;
    if (s.ultAccentMat) s.ultAccentMat.opacity = fieryFade * 0.88;
    if (s.extraArcMat) s.extraArcMat.opacity = thinFade * 0.92;
  }

  // 2. Update Jagged White Anime Impact Crowns (Photo-2!)
  for (let i = activeCrowns.length - 1; i >= 0; i--) {
    const cr = activeCrowns[i];
    cr.life -= dt;
    if (cr.life <= 0) {
      fxGroup.remove(cr.root);
      cr.mats.forEach(m => m.dispose());
      activeCrowns.splice(i, 1);
      continue;
    }

    const p = 1 - cr.life / cr.maxLife;
    // Snappy explosive expansion from 0.92 -> 1.42 with vertical spike stretch!
    const pop = p < 0.25 ? (0.92 + (p / 0.25) * 0.36) : (1.28 + (p - 0.25) * 0.22);
    const stretchY = pop * (1.0 + p * 0.32);
    cr.root.scale.set(cr.baseScale * pop, cr.baseScale * stretchY, cr.baseScale * pop);

    // Stay blinding bright during the impact frame (p < 0.46), then snap out cleanly!
    const alpha = p < 0.46 ? 1.0 : Math.max(0, Math.pow(1 - (p - 0.46) / 0.54, 1.3));
    for (const item of cr.crownMats) {
      item.m.opacity = alpha * item.baseOp;
    }
    cr.starBaseMat.opacity = alpha * 0.96;
    cr.starGlowMat.opacity = alpha * 0.95;
  }

  // 3. Update Velocity-Aligned Fiery Spark Streaks (Photo-1 & Photo-3!)
  const dragPow = Math.max(0.1, dt * 60);
  for (let i = activeSparks.length - 1; i >= 0; i--) {
    const sp = activeSparks[i];
    sp.life -= dt;
    if (sp.life <= 0) {
      fxGroup.remove(sp.mesh);
      sp.mat.dispose();
      activeSparks.splice(i, 1);
      continue;
    }

    const p = 1 - sp.life / sp.maxLife;
    const dFactor = Math.pow(sp.drag, dragPow);
    sp.vx *= dFactor;
    sp.vz *= dFactor;
    sp.vy = sp.vy * dFactor - sp.gravity * dt;

    sp.mesh.position.x += sp.vx * dt;
    sp.mesh.position.y = Math.max(0.10, sp.mesh.position.y + sp.vy * dt);
    sp.mesh.position.z += sp.vz * dt;

    const speed = Math.hypot(sp.vx, sp.vy, sp.vz);
    const lenNow = Math.max(0.24, sp.baseLen * (0.42 + Math.min(1.25, speed / 9.0)) * (1 - p * 0.42));
    const thickNow = sp.thickness * (1 - p * 0.5);
    sp.mesh.scale.set(thickNow, thickNow, lenNow);

    if (speed > 0.15) {
      sp.mesh.lookAt(
        sp.mesh.position.x + sp.vx,
        sp.mesh.position.y + sp.vy,
        sp.mesh.position.z + sp.vz
      );
    }

    sp.mat.opacity = p < 0.40 ? 1.0 : Math.max(0, 1 - (p - 0.40) / 0.60);
  }
}

export function clearSlashVfx(fxGroup) {
  for (const s of activeSlashes) {
    fxGroup.remove(s.root);
    s.mats.forEach(m => m.dispose());
  }
  activeSlashes.length = 0;

  for (const cr of activeCrowns) {
    fxGroup.remove(cr.root);
    cr.mats.forEach(m => m.dispose());
  }
  activeCrowns.length = 0;

  for (const sp of activeSparks) {
    fxGroup.remove(sp.mesh);
    sp.mat.dispose();
  }
  activeSparks.length = 0;
}
