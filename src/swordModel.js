import * as THREE from 'three';

/**
 * Custom 3D Sculpted Ancient Rune Sword (built from 4-view orthographic turnaround reference)
 * Features:
 *  - Faceted metallic indigo-violet beveled steel blade with lighter silver-lavender cutting edges
 *  - True see-through hollow vertical cutout slot in the upper blade framed with golden inner trim
 *  - Engraved ancient golden rune pillar along the lower blade + golden V-chevron wrap collar
 *  - Upper golden rune spire medallion leading into a sharp 4-sided diamond spear point
 *  - Sweeping curved horned golden crossguard (ExtrudeGeometry with crisp bevels)
 *  - Prominent faceted hexagonal deep-amethyst central gem (front & back) + metallic diamond crest
 *  - Ribbed dark-indigo wrapped grip with vertical golden rune spine & faceted gold pommel w/ purple diamond
 */

let swordCache = null;

function makeGoldRuneTextures() {
  const W = 256;
  const H = 1024;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');

  // Rich brushed antique gold metallic plate background
  const bg = ctx.createLinearGradient(0, 0, W, 0);
  bg.addColorStop(0.0, '#b98b2c');
  bg.addColorStop(0.18, '#e8c45e');
  bg.addColorStop(0.5, '#f5d97e');
  bg.addColorStop(0.82, '#e2ba52');
  bg.addColorStop(1.0, '#ad7e22');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle recessed border lines running vertically along the gold rune tablet
  ctx.strokeStyle = 'rgba(110, 58, 14, 0.55)';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 12, W - 36, H - 24);

  // Bump canvas (white = raised gold, dark = engraved rune channels)
  const bcv = document.createElement('canvas');
  bcv.width = W;
  bcv.height = H;
  const bctx = bcv.getContext('2d');
  bctx.fillStyle = '#e5e5e5';
  bctx.fillRect(0, 0, W, H);
  bctx.strokeStyle = '#606060';
  bctx.lineWidth = 6;
  bctx.strokeRect(18, 12, W - 36, H - 24);

  // Draw intricate ancient crimson-bronze rune glyphs vertically (matching reference!)
  const drawGlyph = (gCtx, cx, cy, size, variant) => {
    gCtx.save();
    gCtx.translate(cx, cy);
    gCtx.lineCap = 'square';
    gCtx.lineJoin = 'miter';
    const r = size * 0.44;
    gCtx.beginPath();
    switch (variant % 8) {
      case 0: // Seal cross with corner hooks
        gCtx.moveTo(-r, -r * 0.7); gCtx.lineTo(r, -r * 0.7);
        gCtx.moveTo(0, -r); gCtx.lineTo(0, r);
        gCtx.moveTo(-r * 0.8, 0); gCtx.lineTo(r * 0.8, 0);
        gCtx.moveTo(-r * 0.7, r * 0.7); gCtx.lineTo(r * 0.7, r * 0.7);
        gCtx.moveTo(-r, -r * 0.7); gCtx.lineTo(-r, 0);
        gCtx.moveTo(r, 0); gCtx.lineTo(r, r * 0.7);
        break;
      case 1: // Twin vertical pillars + top arch & inner dots
        gCtx.moveTo(-r * 0.85, r * 0.85); gCtx.lineTo(-r * 0.85, -r * 0.75);
        gCtx.lineTo(r * 0.85, -r * 0.75); gCtx.lineTo(r * 0.85, r * 0.85);
        gCtx.moveTo(-r * 0.4, -r * 0.2); gCtx.lineTo(r * 0.4, -r * 0.2);
        gCtx.moveTo(0, -r * 0.75); gCtx.lineTo(0, r * 0.85);
        gCtx.moveTo(-r * 0.45, r * 0.4); gCtx.lineTo(r * 0.45, r * 0.4);
        break;
      case 2: // Angular rune diamond with wings
        gCtx.moveTo(0, -r * 0.95); gCtx.lineTo(r * 0.8, 0); gCtx.lineTo(0, r * 0.95); gCtx.lineTo(-r * 0.8, 0); gCtx.closePath();
        gCtx.moveTo(-r * 0.95, -r * 0.5); gCtx.lineTo(-r * 0.4, -r * 0.5);
        gCtx.moveTo(r * 0.4, r * 0.5); gCtx.lineTo(r * 0.95, r * 0.5);
        gCtx.moveTo(0, -r * 0.45); gCtx.lineTo(0, r * 0.45);
        break;
      case 3: // Forked trident seal
        gCtx.moveTo(-r * 0.75, -r * 0.85); gCtx.lineTo(-r * 0.75, r * 0.15); gCtx.lineTo(r * 0.75, r * 0.15); gCtx.lineTo(r * 0.75, -r * 0.85);
        gCtx.moveTo(0, -r * 0.9); gCtx.lineTo(0, r * 0.95);
        gCtx.moveTo(-r * 0.6, r * 0.7); gCtx.lineTo(r * 0.6, r * 0.7);
        break;
      case 4: // Divider line + hourglass seal
        gCtx.moveTo(-r * 0.75, -r * 0.8); gCtx.lineTo(r * 0.75, -r * 0.8);
        gCtx.lineTo(-r * 0.75, r * 0.8); gCtx.lineTo(r * 0.75, r * 0.8);
        gCtx.moveTo(-r * 0.9, 0); gCtx.lineTo(r * 0.9, 0);
        break;
      case 5: // Step-crest kanji-like seal
        gCtx.moveTo(-r * 0.85, -r * 0.85); gCtx.lineTo(r * 0.85, -r * 0.85);
        gCtx.moveTo(-r * 0.65, -r * 0.3); gCtx.lineTo(r * 0.65, -r * 0.3); gCtx.lineTo(r * 0.65, r * 0.35); gCtx.lineTo(-r * 0.65, r * 0.35); gCtx.closePath();
        gCtx.moveTo(0, -r * 0.85); gCtx.lineTo(0, r * 0.95);
        gCtx.moveTo(-r * 0.85, r * 0.85); gCtx.lineTo(r * 0.85, r * 0.85);
        break;
      case 6: // Spiral hook glyph
        gCtx.moveTo(-r * 0.8, -r * 0.8); gCtx.lineTo(r * 0.8, -r * 0.8); gCtx.lineTo(r * 0.8, r * 0.8);
        gCtx.lineTo(-r * 0.4, r * 0.8); gCtx.lineTo(-r * 0.4, -r * 0.25); gCtx.lineTo(r * 0.3, -r * 0.25);
        gCtx.lineTo(r * 0.3, r * 0.3);
        break;
      default: // Twin chevron & vertical talisman spine
        gCtx.moveTo(-r * 0.8, -r * 0.2); gCtx.lineTo(0, -r * 0.9); gCtx.lineTo(r * 0.8, -r * 0.2);
        gCtx.moveTo(-r * 0.8, r * 0.4); gCtx.lineTo(0, -r * 0.25); gCtx.lineTo(r * 0.8, r * 0.4);
        gCtx.moveTo(0, -r * 0.9); gCtx.lineTo(0, r * 0.95);
        break;
    }
    gCtx.stroke();
    gCtx.restore();
  };

  ctx.strokeStyle = '#8b261d'; // Deep engraved crimson-russet rune ink from reference!
  ctx.lineWidth = 10;
  bctx.strokeStyle = '#222222';
  bctx.lineWidth = 11;

  const glyphCount = 11;
  for (let i = 0; i < glyphCount; i++) {
    const cy = 62 + i * 86;
    drawGlyph(ctx, W / 2, cy, 62, i);
    drawGlyph(bctx, W / 2, cy, 62, i);
    if (i < glyphCount - 1) {
      // Short vertical divider bar between rune clusters (matching reference!)
      ctx.beginPath(); ctx.moveTo(W / 2, cy + 36); ctx.lineTo(W / 2, cy + 50); ctx.stroke();
      bctx.beginPath(); bctx.moveTo(W / 2, cy + 36); bctx.lineTo(W / 2, cy + 50); bctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bcv);
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

function makeBladeSteelTexture() {
  const W = 256;
  const H = 512;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');

  // Stylized faceted slate-indigo steel with gleaming cool silver-lavender bevel highlights!
  const base = ctx.createLinearGradient(0, 0, W, 0);
  base.addColorStop(0.0, '#b9b4d8');  // Razor outer cutting edge (bright lavender-silver)
  base.addColorStop(0.16, '#76709b'); // Edge bevel midtone
  base.addColorStop(0.42, '#4a456e'); // Deep indigo-slate fuller face
  base.addColorStop(0.58, '#4a456e');
  base.addColorStop(0.84, '#76709b');
  base.addColorStop(1.0, '#b9b4d8');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // Diagonal low-poly stylized metallic light bands (matching the crisp faceted sheen in photo-1!)
  for (let i = 0; i < 6; i++) {
    const y0 = i * 95 - 30;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(215, 212, 245, 0.14)' : 'rgba(28, 24, 52, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.lineTo(W, y0 + 55);
    ctx.lineTo(W, y0 + 95);
    ctx.lineTo(0, y0 + 40);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeGripWrapTexture() {
  const W = 128;
  const H = 256;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#332e54';
  ctx.fillRect(0, 0, W, H);

  // Subtle horizontal cord wrap ridges (clearly visible in Side & 3D View!)
  for (let y = 0; y < H; y += 16) {
    ctx.fillStyle = 'rgba(135, 128, 185, 0.22)';
    ctx.fillRect(0, y, W, 3);
    ctx.fillStyle = 'rgba(15, 12, 32, 0.42)';
    ctx.fillRect(0, y + 12, W, 4);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Helper: Builds a clean double-sided diamond-beveled blade slab with trapezoidal taper along +Z!
 * Flat broad face lies in the XZ plane (facing +Y / -Y so Top-Down camera sees the full ornate Front view!).
 */
function createBeveledBladeSection(x0Left, x0Right, x1Left, x1Right, z0, z1, thick0, thick1) {
  // 8 corners + 4 ridge spine points (6 vertices at z0, 6 vertices at z1 -> crisp beveled diamond edges!)
  const mid0 = (x0Left + x0Right) * 0.5;
  const mid1 = (x1Left + x1Right) * 0.5;
  const bevelInset0 = (x0Right - x0Left) * 0.22;
  const bevelInset1 = (x1Right - x1Left) * 0.22;

  const ring = (xL, xR, z, th, inset) => [
    [xL, 0, z],                       // 0: razor left edge
    [xL + inset, th, z],              // 1: top-left bevel ridge
    [xR - inset, th, z],              // 2: top-right bevel ridge
    [xR, 0, z],                       // 3: razor right edge
    [xR - inset, -th, z],             // 4: bottom-right bevel ridge
    [xL + inset, -th, z]              // 5: bottom-left bevel ridge
  ];

  const r0 = ring(x0Left, x0Right, z0, thick0, bevelInset0);
  const r1 = ring(x1Left, x1Right, z1, thick1, bevelInset1);

  const positions = [];
  const uvs = [];
  const pushTri = (a, b, c, ua, ub, uc) => {
    positions.push(...a, ...b, ...c);
    uvs.push(...ua, ...ub, ...uc);
  };

  // UV X maps edge (0) -> ridge (0.22) -> ridge (0.78) -> edge (1.0)
  const uMap = [0.0, 0.22, 0.78, 1.0, 0.78, 0.22];
  for (let i = 0; i < 6; i++) {
    const ni = (i + 1) % 6;
    const p00 = r0[i], p01 = r0[ni];
    const p10 = r1[i], p11 = r1[ni];
    pushTri(p00, p10, p11, [uMap[i], 0], [uMap[i], 1], [uMap[ni], 1]);
    pushTri(p00, p11, p01, [uMap[i], 0], [uMap[ni], 1], [uMap[ni], 0]);
  }

  // Cap z0 & z1 ends cleanly
  const c0 = [mid0, 0, z0];
  const c1 = [mid1, 0, z1];
  for (let i = 0; i < 6; i++) {
    const ni = (i + 1) % 6;
    pushTri(c0, r0[ni], r0[i], [0.5, 0], [uMap[ni], 0], [uMap[i], 0]);
    pushTri(c1, r1[i], r1[ni], [0.5, 1], [uMap[i], 1], [uMap[ni], 1]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper: Builds the sharp 4-sided faceted diamond spear tip tapering from z0 to point at zTip!
 */
function createFacetedTipGeo(halfW, z0, zTip, halfThick) {
  const r0 = [
    [-halfW, 0, z0],
    [0, halfThick, z0],
    [halfW, 0, z0],
    [0, -halfThick, z0]
  ];
  const tip = [0, 0, zTip];
  const positions = [];
  const uvs = [];
  const uMap = [0.0, 0.5, 1.0, 0.5];

  for (let i = 0; i < 4; i++) {
    const ni = (i + 1) % 4;
    positions.push(...r0[i], ...tip, ...r0[ni]);
    uvs.push(uMap[i], 0, 0.5, 1, uMap[ni], 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper: Builds the iconic sweeping upward-curving horned golden crossguard using ExtrudeGeometry!
 */
function createHornedCrossguardGeo() {
  // Draw exact 2D silhouette in XY plane (X = width, Y = forward along blade), then rotate onto XZ!
  const shape = new THREE.Shape();
  // Start at bottom center under gem housing
  shape.moveTo(0, -0.095);
  // Sweep out right, dip subtly, then curve dramatically UPWARD into a razor horned crescent tip!
  shape.lineTo(0.085, -0.08);
  shape.quadraticCurveTo(0.24, -0.06, 0.34, 0.05);
  shape.quadraticCurveTo(0.39, 0.14, 0.345, 0.255); // Outer horn tip peak!
  // Sharp inner horn hook curving cleanly back into the upper guard shoulder
  shape.quadraticCurveTo(0.315, 0.16, 0.26, 0.095);
  shape.quadraticCurveTo(0.19, 0.04, 0.115, 0.045);
  shape.lineTo(0.155, 0.085); // Crisp faceted shoulder fin flanking blade base
  shape.lineTo(0.08, 0.125);
  shape.lineTo(0, 0.145);     // Top center crest peak

  // Mirror left side identically!
  shape.lineTo(-0.08, 0.125);
  shape.lineTo(-0.155, 0.085);
  shape.lineTo(-0.115, 0.045);
  shape.quadraticCurveTo(-0.19, 0.04, -0.26, 0.095);
  shape.quadraticCurveTo(-0.315, 0.16, -0.345, 0.255);
  shape.quadraticCurveTo(-0.39, 0.14, -0.34, 0.05);
  shape.quadraticCurveTo(-0.24, -0.06, -0.085, -0.08);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.016,
    bevelSegments: 2,
    curveSegments: 14
  });
  // Center extrusion depth around Z=0, then rotate -90 deg around X so Y becomes +Z (along blade) and thickness lies along Y!
  geo.translate(0, 0, -0.0275);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper: Builds the signature golden inverted-V Chevron collar wrapping the blade at ~63% height!
 */
function createChevronCollarGeo() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.135);
  shape.lineTo(0.115, 0.0);
  shape.lineTo(0.115, -0.055);
  shape.lineTo(0, 0.072);
  shape.lineTo(-0.115, -0.055);
  shape.lineTo(-0.115, 0.0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.062,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 1
  });
  geo.translate(0, 0, -0.031);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function getSwordAssets() {
  if (swordCache) return swordCache;
  const runeTex = makeGoldRuneTextures();
  const steelTex = makeBladeSteelTexture();
  const gripTex = makeGripWrapTexture();

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe8c152,
    metalness: 0.82,
    roughness: 0.24,
    emissive: 0x3a2404,
    emissiveIntensity: 0.22
  });

  const goldDarkMat = new THREE.MeshStandardMaterial({
    color: 0xc29330,
    metalness: 0.84,
    roughness: 0.30
  });

  const runePlateMat = new THREE.MeshStandardMaterial({
    map: runeTex.map,
    bumpMap: runeTex.bumpMap,
    bumpScale: 0.015,
    metalness: 0.72,
    roughness: 0.28,
    emissive: 0x3a2204,
    emissiveIntensity: 0.24
  });

  const steelMat = new THREE.MeshStandardMaterial({
    map: steelTex,
    color: 0xd9d4f5,
    metalness: 0.74,
    roughness: 0.26,
    emissive: 0x1e1942,
    emissiveIntensity: 0.25
  });

  const tipSteelMat = new THREE.MeshStandardMaterial({
    color: 0xc6c1e8,
    metalness: 0.82,
    roughness: 0.18,
    emissive: 0x2a2458,
    emissiveIntensity: 0.25
  });

  const gripMat = new THREE.MeshStandardMaterial({
    map: gripTex,
    color: 0x453e6e,
    roughness: 0.65,
    metalness: 0.18
  });

  const amethystMat = new THREE.MeshStandardMaterial({
    color: 0x7e22ce,
    emissive: 0x6b21a8,
    emissiveIntensity: 0.85,
    metalness: 0.25,
    roughness: 0.08,
    flatShading: true
  });

  const crestMetalMat = new THREE.MeshStandardMaterial({
    color: 0x8f88b8,
    metalness: 0.78,
    roughness: 0.22
  });

  swordCache = {
    goldMat,
    goldDarkMat,
    runePlateMat,
    steelMat,
    tipSteelMat,
    gripMat,
    amethystMat,
    crestMetalMat,

    // Pre-built reusable geometries (normalized unit sword: grip center at z=0, pommel at z=-0.34, blade tip at z=+1.66 -> total 2.00 units!)
    geoGuard: createHornedCrossguardGeo(),
    geoChevron: createChevronCollarGeo(),

    // Lower flared blade base (right above guard, z = 0.26 -> 0.44)
    geoBladeBase: createBeveledBladeSection(-0.155, 0.155, -0.125, 0.125, 0.26, 0.44, 0.036, 0.034),
    // Lower main blade body (z = 0.44 -> 0.96, gently tapering to chevron collar)
    geoBladeMid: createBeveledBladeSection(-0.125, 0.125, -0.105, 0.105, 0.44, 0.96, 0.034, 0.030),

    // Upper split twin metallic rails surrounding the TRUE SEE-THROUGH HOLLOW SLOT (z = 0.95 -> 1.38)!
    geoRailLeft: createBeveledBladeSection(-0.102, -0.028, -0.086, -0.026, 0.95, 1.38, 0.028, 0.024),
    geoRailRight: createBeveledBladeSection(0.028, 0.102, 0.026, 0.086, 0.95, 1.38, 0.028, 0.024),

    // Upper solid crown section above the hollow slot (z = 1.37 -> 1.54)
    geoBladeUpper: createBeveledBladeSection(-0.086, 0.086, -0.072, 0.072, 1.37, 1.54, 0.024, 0.020),
    // Razor 4-sided faceted diamond spear point (z = 1.54 -> 1.78)
    geoTip: createFacetedTipGeo(0.072, 1.54, 1.78, 0.020)
  };
  return swordCache;
}

/**
 * Creates a complete 3D Ancient Rune Sword mesh group.
 * Origin `(0, 0, 0)` sits right at the center of the Rider's fist grip!
 * Blade extends cleanly along `+Z`, broad ornate face faces `+Y` (upward toward Top-Down 3D camera!).
 */
export function createRuneSwordMesh(scale = 1.0) {
  const a = getSwordAssets();
  const group = new THREE.Group();

  // ------------------------------------------------------------
  // 1. WRAPPED DARK-INDIGO GRIP + VERTICAL GOLD RUNE SPINE (z = -0.22 -> +0.16)
  // ------------------------------------------------------------
  const gripGeo = new THREE.CylinderGeometry(0.044, 0.038, 0.36, 10);
  gripGeo.rotateX(Math.PI / 2);
  gripGeo.scale(1.18, 0.78, 1.0); // Oval sword grip cross-section
  const grip = new THREE.Mesh(gripGeo, a.gripMat);
  grip.position.z = -0.02;
  grip.castShadow = true;
  group.add(grip);

  // Vertical golden rune inlay strip along BOTH top & bottom grip faces!
  const gripRune = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.072, 0.31), a.runePlateMat);
  gripRune.position.z = -0.02;
  group.add(gripRune);

  // Gold ferrule collar rings at top and bottom of grip
  const collarTop = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.050, 0.045, 8), a.goldMat);
  collarTop.rotation.x = Math.PI / 2;
  collarTop.scale.set(1.15, 0.85, 1);
  collarTop.position.z = 0.16;
  const collarBot = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.052, 0.038, 8), a.goldMat);
  collarBot.rotation.x = Math.PI / 2;
  collarBot.scale.set(1.15, 0.85, 1);
  collarBot.position.z = -0.205;
  group.add(collarTop, collarBot);

  // ------------------------------------------------------------
  // 2. FACETED GOLD POMMEL + INSET PURPLE DIAMOND GEM (z = -0.22 -> -0.35)
  // ------------------------------------------------------------
  const pommelBody = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.064, 0.065, 6), a.goldMat);
  pommelBody.rotation.x = Math.PI / 2;
  pommelBody.scale.set(1.05, 0.76, 1);
  pommelBody.position.z = -0.255;

  const pommelTip = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.08, 6), a.goldMat);
  pommelTip.rotation.x = -Math.PI / 2;
  pommelTip.scale.set(1.05, 0.76, 1);
  pommelTip.position.z = -0.325;

  // Small purple diamond crystal inset into pommel (visible on front & back!)
  const pommelGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.030, 0), a.amethystMat);
  pommelGem.scale.set(0.85, 1.55, 1.15);
  pommelGem.position.z = -0.275;
  group.add(pommelBody, pommelTip, pommelGem);

  // ------------------------------------------------------------
  // 3. SWEEPING HORNED GOLDEN CROSSGUARD + CENTRAL AMETHYST JEWEL (z = +0.18 -> +0.46)
  // ------------------------------------------------------------
  const guard = new THREE.Mesh(a.geoGuard, a.goldMat);
  guard.position.z = 0.255;
  guard.castShadow = true;
  group.add(guard);

  // Hexagonal raised gold bezel cradling the central Amethyst Gem (front & back!)
  const gemBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.115, 6), a.goldDarkMat);
  gemBezel.position.z = 0.245;
  group.add(gemBezel);

  // Prominent Faceted Hexagonal Deep-Purple Amethyst Jewel (protrudes cleanly front & back like Side View!)
  const gemCore = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.082, 0.138, 6), a.amethystMat);
  gemCore.position.z = 0.245;
  const gemCapTop = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.066, 0.024, 6), a.amethystMat);
  gemCapTop.position.set(0, 0.074, 0.245);
  const gemCapBot = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.042, 0.024, 6), a.amethystMat);
  gemCapBot.position.set(0, -0.074, 0.245);
  group.add(gemCore, gemCapTop, gemCapBot);

  // Sleek silver-indigo vertical crest diamond right above the purple gem (matching photo-1!)
  const crestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.096, 0.095), a.crestMetalMat);
  crestPlate.position.z = 0.355;
  group.add(crestPlate);

  // ------------------------------------------------------------
  // 4. LOWER FACETED INDIGO-VIOLET BLADE + CENTRAL GOLDEN RUNE PILLAR + CHEVRON COLLAR
  // ------------------------------------------------------------
  const bladeBase = new THREE.Mesh(a.geoBladeBase, a.steelMat);
  const bladeMid = new THREE.Mesh(a.geoBladeMid, a.steelMat);
  bladeBase.castShadow = true;
  bladeMid.castShadow = true;
  group.add(bladeBase, bladeMid);

  // Prominent Central Raised Golden Rune Pillar running up the lower blade (front & back!)
  const lowerRuneGeo = new THREE.BoxGeometry(0.072, 0.074, 0.62);
  const lowerRune = new THREE.Mesh(lowerRuneGeo, a.runePlateMat);
  lowerRune.position.z = 0.68;
  group.add(lowerRune);

  // Golden side trim framing the central rune pillar
  [-0.041, 0.041].forEach(rx => {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.068, 0.60), a.goldMat);
    trim.position.set(rx, 0, 0.67);
    group.add(trim);
  });

  // Iconic Golden Inverted-V Chevron Wrap Collar around the blade at z = 0.96!
  const chevron = new THREE.Mesh(a.geoChevron, a.goldMat);
  chevron.position.z = 0.955;
  chevron.castShadow = true;
  group.add(chevron);

  // ------------------------------------------------------------
  // 5. UPPER SPLIT BLADE WITH TRUE SEE-THROUGH HOLLOW SLOT + UPPER RUNE SPIRE + SPEAR TIP!
  // ------------------------------------------------------------
  const railLeft = new THREE.Mesh(a.geoRailLeft, a.steelMat);
  const railRight = new THREE.Mesh(a.geoRailRight, a.steelMat);
  railLeft.castShadow = true;
  railRight.castShadow = true;
  group.add(railLeft, railRight);

  // Crisp golden inner framing rails lining the hollow cutout slot!
  [-0.025, 0.025].forEach(sx => {
    const slotRim = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.046, 0.37), a.goldMat);
    slotRim.position.set(sx, 0, 1.185);
    group.add(slotRim);
  });
  // Top & bottom V-caps closing the golden slot frame cleanly
  const slotCapTop = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.046, 0.024), a.goldMat);
  slotCapTop.position.z = 1.375;
  group.add(slotCapTop);

  // Upper solid metallic crown + upper narrow golden rune spire medallion (z = 1.38 -> 1.59)
  const bladeUpper = new THREE.Mesh(a.geoBladeUpper, a.steelMat);
  const upperRune = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.048, 0.21), a.runePlateMat);
  upperRune.position.z = 1.48;
  const upperSpireTip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.06, 4), a.goldMat);
  upperSpireTip.rotation.x = Math.PI / 2;
  upperSpireTip.position.z = 1.61;
  group.add(bladeUpper, upperRune, upperSpireTip);

  // Sharp Gleaming Silver-Lavender 4-Sided Diamond Spear Point (z = 1.54 -> 1.78)!
  const tip = new THREE.Mesh(a.geoTip, a.tipSteelMat);
  tip.castShadow = true;
  group.add(tip);

  group.scale.setScalar(scale);
  return group;
}
