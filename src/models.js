import * as THREE from 'three';

function stdMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.42,
    metalness: opts.metalness ?? 0.28,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0
  });
}

/**
 * High-detail 3D Chibi Kamen Rider Builder
 * Features chunky heroic chibi proportions, multi-part sculpted helmet,
 * compound eyes with visor rim, glowing Driver Belt, articulated scarf/cape/wings,
 * custom energy weapon, and a built-in 3D slash arc mesh.
 */
export function createChibiRider(driver) {
  const col = driver.c;
  const root = new THREE.Group();

  const armorMat = stdMat(col.armor, { roughness: 0.24, metalness: 0.45 });
  const darkMat = stdMat(col.dark, { roughness: 0.36, metalness: 0.35 });
  const subMat = stdMat(col.sub, { roughness: 0.58, metalness: 0.16 });
  const beltMat = stdMat(col.belt, { roughness: 0.18, metalness: 0.72 });
  const trimMat = stdMat(0xf8fafc, { roughness: 0.22, metalness: 0.55 });
  const eyeMat = stdMat(col.eye, {
    roughness: 0.08,
    metalness: 0.12,
    emissive: col.eye,
    emissiveIntensity: 1.05
  });
  const coreMat = stdMat(col.core, {
    roughness: 0.12,
    emissive: col.core,
    emissiveIntensity: 1.25
  });
  const scarfMat = stdMat(col.scarf, { roughness: 0.62, metalness: 0.06 });

  // Ground shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const body = new THREE.Group();
  root.add(body);

  // Chunky Chibi Legs + Knee Guards + Boots
  function makeLeg(side) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.22, 0.46, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.16, 4, 8), subMat);
    thigh.position.y = -0.14;
    thigh.castShadow = true;
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.1), armorMat);
    knee.position.set(0, -0.22, 0.12);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.38), darkMat);
    boot.position.set(0, -0.36, 0.05);
    boot.castShadow = true;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.4), trimMat);
    sole.position.set(0, -0.44, 0.05);
    leg.add(thigh, knee, boot, sole);
    return leg;
  }
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  // Torso + Layered Chest Armor + Collar
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.64, 12), subMat);
  torso.position.y = 0.78;
  torso.castShadow = true;
  body.add(torso);

  const chestL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.56), armorMat);
  chestL.position.set(-0.2, 0.9, 0.02);
  chestL.rotation.z = 0.08;
  chestL.castShadow = true;
  const chestR = chestL.clone();
  chestR.position.x = 0.2;
  chestR.rotation.z = -0.08;
  const sternum = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), coreMat);
  sternum.position.set(0, 0.9, 0.32);
  sternum.scale.set(1, 1.2, 0.5);
  body.add(chestL, chestR, sternum);

  // Sculpted Shoulder Pauldrons
  const pauldronGeo = new THREE.SphereGeometry(0.25, 12, 10);
  const lPad = new THREE.Mesh(pauldronGeo, armorMat);
  lPad.position.set(-0.48, 1.04, 0);
  lPad.scale.set(1.12, 0.82, 1.06);
  lPad.castShadow = true;
  const rPad = lPad.clone();
  rPad.position.x = 0.48;
  body.add(lPad, rPad);

  // ICONIC HENSHIN DRIVER BELT (with side grips + glowing turbine core)
  const beltBand = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 16), beltMat);
  beltBand.position.y = 0.52;
  const buckleBase = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.26, 0.16), stdMat(0x111827, { roughness: 0.25, metalness: 0.7 }));
  buckleBase.position.set(0, 0.52, 0.36);
  const buckleFrame = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 16), beltMat);
  buckleFrame.position.set(0, 0.52, 0.45);
  const beltCore = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 14), coreMat);
  beltCore.rotation.x = Math.PI / 2;
  beltCore.position.set(0, 0.52, 0.43);
  const leverL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.08), eyeMat);
  leverL.position.set(-0.24, 0.54, 0.38);
  const leverR = leverL.clone();
  leverR.position.x = 0.24;
  body.add(beltBand, buckleBase, buckleFrame, beltCore, leverL, leverR);

  // Articulated Chibi Arms + Gauntlets
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.5, 0.96, 0);
  const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 4, 8), darkMat);
  lUpper.position.y = -0.18;
  lUpper.castShadow = true;
  const lFist = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), armorMat);
  lFist.position.y = -0.36;
  leftArm.add(lUpper, lFist);
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.5, 0.96, 0);
  const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 4, 8), armorMat);
  rUpper.position.y = -0.18;
  rUpper.castShadow = true;
  const rFist = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), armorMat);
  rFist.position.y = -0.36;
  rightArm.add(rUpper, rFist);

  // Driver Signature Rider Energy Katana (sleek gleaming silver-white edge + glowing core!)
  const bladeCoreMat = stdMat(0xf8fafc, { emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.12, metalness: 0.85 });
  const bladeEdgeMat = stdMat(col.fx, { emissive: col.fx, emissiveIntensity: 1.15, roughness: 0.1 });
  const weapon = new THREE.Group();
  weapon.position.set(0, -0.36, 0.12);
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.36, 8), beltMat);
  hilt.rotation.x = Math.PI / 2;
  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 10), stdMat(0xfbbf24, { metalness: 0.8, roughness: 0.2 }));
  tsuba.rotation.x = Math.PI / 2;
  tsuba.position.z = 0.16;
  const bladeLen = driver.rarity === 'SSR' ? 1.55 : 1.32;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, bladeLen), bladeCoreMat);
  blade.position.z = bladeLen / 2 + 0.17;
  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 4), bladeCoreMat);
  bladeTip.rotation.x = Math.PI / 2;
  bladeTip.scale.set(0.55, 1.0, 1.0);
  bladeTip.position.z = bladeLen + 0.27;
  const energyEdge = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.042, bladeLen * 0.92), bladeEdgeMat);
  energyEdge.position.set(0, 0.042, bladeLen / 2 + 0.17);
  weapon.add(hilt, tsuba, blade, bladeTip, energyEdge);
  weapon.visible = true;
  rightArm.add(weapon);
  body.add(rightArm);

  // Legacy placeholder kept hidden (replaced by multi-layer 3D Anime Slash VFX engine in slashVfx.js!)
  const slashArc = new THREE.Group();
  slashArc.visible = false;
  body.add(slashArc);

  // Iconic Flowing Rider Scarf
  const scarfPivot = new THREE.Group();
  scarfPivot.position.set(0, 1.12, -0.2);
  const neckWrap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 8, 16), scarfMat);
  neckWrap.rotation.x = Math.PI / 2;
  neckWrap.position.set(0, 0, 0.2);
  const scarf1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.65), scarfMat);
  scarf1.position.set(0, -0.02, -0.28);
  scarf1.castShadow = true;
  const scarf2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.62), scarfMat);
  scarf2.position.set(0, -0.1, -0.82);
  scarf2.rotation.x = 0.22;
  scarfPivot.add(neckWrap, scarf1, scarf2);
  body.add(scarfPivot);

  // Form-Specific Back Flair (Wings / Cape / Halo)
  if (driver.style === 'falcon' || driver.style === 'cyber') {
    const wGeo = new THREE.BoxGeometry(1.1, 0.08, 0.45);
    const lW = new THREE.Mesh(wGeo, eyeMat);
    lW.position.set(-0.74, 1.04, -0.38);
    lW.rotation.set(0.15, 0.36, 0.36);
    const rW = lW.clone();
    rW.position.x = 0.74;
    rW.rotation.set(0.15, -0.36, -0.36);
    body.add(lW, rW);
  }
  if (driver.style === 'dragoon' || driver.style === 'eclipse' || driver.style === 'overlord') {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 0.08), scarfMat);
    cape.position.set(0, 0.68, -0.38);
    cape.rotation.x = 0.24;
    cape.castShadow = true;
    body.add(cape);
  }
  let halo = null;
  if (driver.style === 'astral' || driver.style === 'overlord' || driver.style === 'eclipse') {
    halo = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.055, 8, 28), eyeMat);
    halo.position.set(0, 1.88, -0.34);
    body.add(halo);
  }

  // BIG EXPRESSIVE CHIBI HELMET HEAD
  const head = new THREE.Group();
  head.position.set(0, 1.58, 0);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.6, 18, 16), armorMat);
  helmet.scale.set(1.08, 0.95, 1.04);
  helmet.castShadow = true;
  head.add(helmet);

  // Forehead Crest Jewel (O-Signal!)
  const oSignal = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), coreMat);
  oSignal.position.set(0, 0.26, 0.56);
  head.add(oSignal);

  // Center Helmet Fin
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.75), darkMat);
  fin.position.set(0, 0.45, -0.05);
  head.add(fin);

  // Sculpted Crusher Mouthplate
  const chin = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.34), subMat);
  chin.position.set(0, -0.26, 0.42);
  const vent = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), beltMat);
  vent.position.set(0, -0.28, 0.58);
  head.add(chin, vent);

  // Iconic Compound Eyes
  if (driver.style === 'cyclops' || driver.style === 'cyber') {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.26, 0.24), eyeMat);
    visor.position.set(0, 0.02, 0.5);
    head.add(visor);
  } else {
    const eyeGeo = new THREE.SphereGeometry(0.2, 14, 10);
    const lEye = new THREE.Mesh(eyeGeo, eyeMat);
    lEye.position.set(-0.25, 0.03, 0.5);
    lEye.scale.set(1.05, 0.85, 0.52);
    lEye.rotation.z = -0.22;
    const rEye = lEye.clone();
    rEye.position.x = 0.25;
    rEye.rotation.z = 0.22;
    head.add(lEye, rEye);
  }

  // Distinct Horns / Antennae / Crown per Driver
  const hornMat = stdMat(col.eye, { metalness: 0.55, roughness: 0.18, emissive: col.eye, emissiveIntensity: 0.35 });
  if (driver.style === 'astral' || driver.style === 'overlord') {
    const mid = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.68, 6), hornMat);
    mid.position.set(0, 0.74, 0.16);
    const lH = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.56, 6), hornMat);
    lH.position.set(-0.36, 0.58, 0.12);
    lH.rotation.z = 0.48;
    const rH = lH.clone();
    rH.position.x = 0.36;
    rH.rotation.z = -0.48;
    head.add(mid, lH, rH);
  } else if (driver.style === 'dragoon' || driver.style === 'eclipse') {
    const lH = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.64, 6), hornMat);
    lH.position.set(-0.34, 0.6, 0.18);
    lH.rotation.set(0.25, 0, 0.52);
    const rH = lH.clone();
    rH.position.x = 0.34;
    rH.rotation.set(0.25, 0, -0.52);
    head.add(lH, rH);
  } else {
    const antGeo = new THREE.CylinderGeometry(0.035, 0.06, 0.58, 8);
    const lA = new THREE.Mesh(antGeo, hornMat);
    lA.position.set(-0.24, 0.62, 0.18);
    lA.rotation.set(0.18, 0, 0.36);
    const rA = lA.clone();
    rA.position.x = 0.24;
    rA.rotation.set(0.18, 0, -0.36);
    head.add(lA, rA);
  }

  body.add(head);

  // Always-Visible X-Ray Silhouette (fades in smoothly when occluded behind/near buildings!)
  const xrayGroup = new THREE.Group();
  const xrayMat = new THREE.MeshBasicMaterial({
    color: col.eye,
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false
  });
  const xrayRingMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false
  });

  const xTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.85, 10), xrayMat);
  xTorso.position.y = 0.72;
  xTorso.renderOrder = 998;

  const xHead = new THREE.Mesh(new THREE.SphereGeometry(0.64, 14, 12), xrayMat);
  xHead.scale.set(1.08, 0.96, 1.04);
  xHead.position.y = 1.58;
  xHead.renderOrder = 998;

  const xRing = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.94, 24), xrayRingMat);
  xRing.rotation.x = -Math.PI / 2;
  xRing.position.y = 0.08;
  xRing.renderOrder = 999;

  const xMarker = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.46, 4), xrayRingMat);
  xMarker.rotation.x = Math.PI;
  xMarker.position.y = 2.7;
  xMarker.renderOrder = 999;

  xrayGroup.add(xTorso, xHead, xRing, xMarker);
  xrayGroup.visible = false;
  body.add(xrayGroup);

  let xrayAlpha = 0;
  function setXray(target, dt, t = 0) {
    xrayAlpha += (target - xrayAlpha) * Math.min(1, dt * 12);
    if (xrayAlpha < 0.015) {
      xrayGroup.visible = false;
      return;
    }
    xrayGroup.visible = true;
    xrayMat.opacity = xrayAlpha * 0.62;
    xrayRingMat.opacity = xrayAlpha * 0.96;
    xMarker.position.y = 2.68 + Math.sin(t * 7) * 0.14;
    xMarker.rotation.y = t * 2.5;
  }

  return { root, body, leftLeg, rightLeg, leftArm, rightArm, weapon, slashArc, scarfPivot, head, halo, setXray };
}

/**
 * Chunky 3D Chibi Kaijin Enemies, Pack Elites & Bosses
 */
export function createEnemyMesh(kind, isBoss = false, isElite = false) {
  const root = new THREE.Group();
  const s = isBoss ? 1.9 : isElite ? 1.32 : 1.0;

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.58 * s, 14),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const body = new THREE.Group();
  body.scale.setScalar(s);
  root.add(body);

  let mainMat;
  if (kind === 'beetle') mainMat = stdMat(isElite ? 0x047857 : 0x15803d, { roughness: 0.28, metalness: 0.45 });
  else if (kind === 'drone') mainMat = stdMat(isElite ? 0x6d28d9 : 0x4338ca, { roughness: 0.22, metalness: 0.68 });
  else if (isBoss) mainMat = stdMat(0x881337, { roughness: 0.26, metalness: 0.56 });
  else mainMat = stdMat(isElite ? 0x7c2d12 : 0x374151, { roughness: 0.48, metalness: 0.28 });

  const eyeColor = kind === 'drone' ? 0x38bdf8 : isBoss ? 0xfacc15 : isElite ? 0xfb923c : 0xef4444;
  const eyeMat = stdMat(eyeColor, { emissive: eyeColor, emissiveIntensity: 1.15 });

  if (kind === 'drone') {
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), mainMat);
    core.position.y = 1.2;
    core.castShadow = true;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), eyeMat);
    eye.position.set(0, 1.2, 0.4);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.06, 6, 18), eyeMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.2;
    body.add(core, eye, ring);
  } else {
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.68, 10), mainMat);
    torso.position.y = 0.64;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), mainMat);
    head.position.y = 1.28;
    head.scale.set(1.06, 0.92, 1.0);
    head.castShadow = true;
    const lEye = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.12), eyeMat);
    lEye.position.set(-0.18, 1.32, 0.42);
    const rEye = lEye.clone();
    rEye.position.x = 0.18;
    body.add(torso, head, lEye, rEye);

    if (kind === 'beetle' || isBoss || isElite) {
      const hMat = stdMat(isBoss ? 0xfacc15 : isElite ? 0xf97316 : 0x84cc16, { roughness: 0.2, metalness: 0.55 });
      const lHorn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 6), hMat);
      lHorn.position.set(-0.32, 1.78, 0.08);
      lHorn.rotation.z = 0.38;
      const rHorn = lHorn.clone();
      rHorn.position.x = 0.32;
      rHorn.rotation.z = -0.38;
      body.add(lHorn, rHorn);
    }
    if (isBoss || isElite) {
      const aura = new THREE.Mesh(
        new THREE.TorusGeometry(isBoss ? 0.78 : 0.65, 0.055, 6, 22),
        stdMat(isBoss ? 0xfacc15 : 0xf97316, { emissive: isBoss ? 0xfacc15 : 0xf97316, emissiveIntensity: 1.25 })
      );
      aura.rotation.x = Math.PI / 2;
      aura.position.y = 0.14;
      body.add(aura);
    }
  }

  return { root, body, mainMat };
}

export function createOreMesh(color) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.62, 0),
    stdMat(0x334155, { roughness: 0.85, metalness: 0.15 })
  );
  base.position.y = 0.32;
  base.castShadow = true;
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.46, 0),
    stdMat(color, { emissive: color, emissiveIntensity: 0.82, roughness: 0.18, metalness: 0.48 })
  );
  crystal.position.set(0, 0.84, 0);
  crystal.castShadow = true;
  const shard = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    stdMat(color, { emissive: color, emissiveIntensity: 0.75, roughness: 0.2 })
  );
  shard.position.set(0.36, 0.52, 0.22);
  shard.rotation.z = -0.45;
  g.add(base, crystal, shard);
  return { group: g, crystal };
}

export function createCrateMesh() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.82, 0.96),
    stdMat(0x92400e, { roughness: 0.72, metalness: 0.08 })
  );
  box.position.y = 0.41;
  box.castShadow = true;
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(1.02, 0.15, 1.02),
    stdMat(0xfbbf24, { metalness: 0.7, roughness: 0.22, emissive: 0xd97706, emissiveIntensity: 0.35 })
  );
  trim.position.y = 0.52;
  const lock = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.22, 0.14),
    stdMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 1.0 })
  );
  lock.position.set(0, 0.52, 0.48);
  g.add(box, trim, lock);
  return g;
}

export function createTowerChestMesh(isBossChest = false) {
  const g = new THREE.Group();
  const primary = isBossChest ? 0xfbbf24 : 0x38bdf8;
  const bodyCol = isBossChest ? 0x7c2d12 : 0x1e293b;

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.82, 1.05),
    stdMat(bodyCol, { roughness: 0.35, metalness: 0.55 })
  );
  base.position.y = 0.45;
  base.castShadow = true;

  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.52, 1.46, 12, 1, false, 0, Math.PI),
    stdMat(bodyCol, { roughness: 0.3, metalness: 0.6 })
  );
  lid.rotation.z = Math.PI / 2;
  lid.position.y = 0.86;

  const band1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.92, 1.12),
    stdMat(primary, { emissive: primary, emissiveIntensity: 0.9, metalness: 0.8, roughness: 0.2 })
  );
  band1.position.set(-0.44, 0.52, 0);
  const band2 = band1.clone();
  band2.position.x = 0.44;

  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    stdMat(0xfef08a, { emissive: primary, emissiveIntensity: 1.6 })
  );
  gem.position.set(0, 0.72, 0.56);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.35, 0.07, 8, 28),
    stdMat(primary, { emissive: primary, emissiveIntensity: 1.4 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.1;

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.95, 5.2, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: primary, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.y = 2.7;

  g.add(base, lid, band1, band2, gem, ring, beam);
  return { group: g, gem, ring, beam };
}

export function createDropMesh(kind) {
  const colorMap = {
    gold: 0xfacc15,
    exp: 0x38bdf8,
    crystal: 0x22d3ee,
    scrap: 0x94a3b8,
    bio: 0x22c55e,
    volt: 0xfde047,
    gem: 0x818cf8,
    heal: 0x34d399
  };
  const col = colorMap[kind] ?? 0xffffff;
  const geo = kind === 'gold'
    ? new THREE.CylinderGeometry(0.26, 0.26, 0.11, 10)
    : kind === 'heal'
      ? new THREE.SphereGeometry(0.25, 10, 8)
      : new THREE.OctahedronGeometry(0.28, 0);
  const mesh = new THREE.Mesh(
    geo,
    stdMat(col, { emissive: col, emissiveIntensity: 0.85, roughness: 0.18, metalness: 0.4 })
  );
  mesh.position.y = 0.45;
  return mesh;
}
