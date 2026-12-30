import * as THREE from 'three';
import { MAX_LV, WORLD_HALF, TIME_PRESETS, DRIVERS, ZONES, CRAFT_ITEMS, MISSIONS, MAT_META } from './data.js';
import { createSFX } from './audio.js';
import { createChibiRider, createEnemyMesh, createOreMesh, createCrateMesh, createDropMesh } from './models.js';
import { buildZoneWorld } from './world.js';
import { updateAssetGlowForTime, beginLoadBatch, waitForLoadBatch, clearWorldAssetInstances } from './assetLoader.js';

const el = id => document.getElementById(id);
const SAVE_KEY = 'henshin_3d_tokyo_v1';

// ============================================================
// 1. PERSISTENT STATE
// ============================================================
function defaultSave() {
  return {
    lv: 1,
    exp: 0,
    gold: 60,
    crystals: 6,
    sp: 0,
    pity: 0,
    stats: { hp: 0, atk: 0, def: 0, spd: 0 },
    mats: { scrap: 2, bio: 1, volt: 0, gem: 0 },
    items: { potion: 3, energy: 1, atkChip: 0, defPlate: 0 },
    unlockedDrivers: ['hopper'],
    driverStars: { hopper: 1 },
    currentDriver: 'hopper',
    zone: 'tokyo',
    timeOfDay: 'day',
    kills: 0,
    bossKills: 0,
    crafts: 0,
    claimedMissions: [],
    lastDaily: '',
    devMode: false,
    sound: true
  };
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const d = defaultSave();
    const p = JSON.parse(raw);
    return {
      ...d,
      ...p,
      stats: { ...d.stats, ...(p.stats || {}) },
      mats: { ...d.mats, ...(p.mats || {}) },
      items: { ...d.items, ...(p.items || {}) },
      driverStars: { ...d.driverStars, ...(p.driverStars || {}) },
      unlockedDrivers: Array.isArray(p.unlockedDrivers) && p.unlockedDrivers.length ? p.unlockedDrivers : ['hopper'],
      claimedMissions: Array.isArray(p.claimedMissions) ? p.claimedMissions : []
    };
  } catch {
    return defaultSave();
  }
}

let save = loadSave();
// Always start inside Tokyo Center on fresh page open so player sees the hub first!
save.zone = 'tokyo';
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} };

const getDriver = id => DRIVERS.find(d => d.id === id) || DRIVERS[0];
const getZone = id => ZONES.find(z => z.id === id) || ZONES[0];
const expNeeded = lv => Math.floor(42 * Math.pow(lv, 1.3));
const isAutoUnlocked = () => save.lv >= MAX_LV || save.devMode;
const sfx = createSFX(() => save.sound);

// Active temporary buffs from Tokyo vending machines, diner, ramen & motorcycle!
const activeBuffs = { speed: 0, atk: 0, def: 0 };
const stationCds = {};

function getDerived() {
  const drv = getDriver(save.currentDriver);
  const stars = save.driverStars[drv.id] || 1;
  const starM = 1 + (stars - 1) * 0.1;
  const baseHp = 115 + (save.lv - 1) * 20 + save.stats.hp * 26 + save.items.defPlate * 18;
  const baseAtk = 18 + (save.lv - 1) * 4 + save.stats.atk * 5 + save.items.atkChip * 6;
  const baseDef = 5 + (save.lv - 1) * 1.3 + save.stats.def * 2.5 + save.items.defPlate * 3;
  const atkBuffM = activeBuffs.atk > 0 ? 1.2 : 1.0;
  const defBuffM = activeBuffs.def > 0 ? 1.25 : 1.0;
  const spdBuffM = activeBuffs.speed > 0 ? 1.3 : 1.0;
  return {
    maxHp: Math.round(baseHp * drv.hpM * starM),
    atk: Math.round(baseAtk * drv.atkM * starM * atkBuffM),
    def: Math.round(baseDef * drv.defM * starM * defBuffM),
    crit: Math.min(65, 10 + save.stats.spd * 3 + (drv.rarity === 'SSR' ? 12 : drv.rarity === 'SR' ? 6 : 0)),
    speed: (7.6 + save.stats.spd * 0.28) * drv.spdM * spdBuffM
  };
}

// ============================================================
// 2. THREE.JS 3D SCENE SETUP (Locked Top-Down Angled Camera)
// ============================================================
const host = el('canvasHost');
const scene = new THREE.Scene();

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
host.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(46, 4 / 3, 0.5, 145);
camera.position.set(0, 16.4, 28.5);

// Lights
const ambientLight = new THREE.AmbientLight(0xffffff, 0.75);
const hemiLight = new THREE.HemisphereLight(0xbbeeff, 0x334155, 0.42);
const sunLight = new THREE.DirectionalLight(0xfff7dc, 1.3);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 75;
sunLight.shadow.camera.left = -26;
sunLight.shadow.camera.right = 26;
sunLight.shadow.camera.top = 26;
sunLight.shadow.camera.bottom = -26;
const indoorLight = new THREE.PointLight(0xffffff, 0, 18, 1.35);
scene.add(ambientLight, hemiLight, sunLight, sunLight.target, indoorLight);

function resizeRenderer() {
  const w = host.clientWidth || 400;
  const h = host.clientHeight || 320;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resizeRenderer);
resizeRenderer();

// ============================================================
// 3. RUNTIME WORLD & ENTITIES
// ============================================================
let worldData = null;
let riderRig = null;
let fxGroup = new THREE.Group();
scene.add(fxGroup);

const player = {
  x: 0,
  z: 9.8,
  yaw: Math.PI,
  hp: 120,
  sp: 35,
  atkCd: 0,
  atkTimer: 0,
  invuln: 0,
  anim: 0,
  moving: false
};

let autoPlay = false;
let godMode = false;
let isDead = false;
let isLoading = true;
let zoneLoadToken = 0;
let clockTime = 0;
let shake = 0;
let stageKills = 0;
let spawnTimer = 2;
let nearStation = null;
let currentBuilding = null;
let walkQueue = [];
let walkArrivalTab = null;

let enemies = [];
let ores = [];
let crates = [];
let drops = [];
let projectiles = [];
let rings = []; // 3D expanding shockwaves / particles
let popups = [];

const LOADING_TIPS = [
  '💡 เคล็ดลับ: เดินเข้าใกล้ตู้กดน้ำ ตู้เกม ร้านราเมน คอนบินิ หรือตู้โทรศัพท์ในเมืองเพื่อกดใช้งานได้!',
  '💡 เคล็ดลับ: เมื่อเดินอ้อมหลังหรือใกล้ตึก ตึกจะโปร่งแสงอัตโนมัติพร้อมเงาเรืองแสงให้เห็นตัวละครชัดตลอดเวลา!',
  '💡 เคล็ดลับ: ลองเดินสำรวจตรอกซอกซอยฝั่งตะวันออกและตะวันตกของโตเกียวเพื่อค้นลังวัตถุดิบฟรี!',
  '💡 เคล็ดลับ: กินเบอร์เกอร์ที่ร้าน Diner (+20% ATK) หรือกดเครื่องดื่มที่ตู้ก่อนวาร์ปไปสู้บอสจะช่วยให้ชนะง่ายขึ้น!'
];

function setLoadingUI(pct, detail, subTitle = null) {
  const fill = el('loadingFill');
  const pctEl = el('loadingPct');
  const detEl = el('loadingDetail');
  const subEl = el('loadingTitleSub');
  if (fill) fill.style.width = `${Math.max(4, Math.min(100, pct))}%`;
  if (pctEl) pctEl.textContent = `${Math.round(pct)}%`;
  if (detEl && detail) detEl.textContent = detail;
  if (subEl && subTitle) subEl.textContent = subTitle;
}

function showLoadingOverlay(zone) {
  const ov = el('loadingOverlay');
  if (!ov) return;
  ov.classList.remove('fade-out', 'hidden');
  const tipEl = el('loadingTip');
  if (tipEl) tipEl.textContent = LOADING_TIPS[Math.floor(Math.random() * LOADING_TIPS.length)];
  setLoadingUI(6, 'กำลังโหลดโมเดล 3D และเท็กซ์เจอร์...', `กำลังเตรียม ${zone.icon} ${zone.name}...`);
}

function hideLoadingOverlay() {
  const ov = el('loadingOverlay');
  if (!ov) return;
  ov.classList.add('fade-out');
}

function applyTimeOfDay(key) {
  const preset = TIME_PRESETS[key] || TIME_PRESETS.day;
  save.timeOfDay = preset.id;
  scene.background = new THREE.Color(preset.sky);
  const isCity = save.zone === 'tokyo';
  const fogDensity = preset.id === 'night' ? (isCity ? 0.0062 : 0.017) : (isCity ? 0.0040 : 0.011);
  scene.fog = new THREE.FogExp2(preset.fog, fogDensity);
  ambientLight.color.setHex(preset.ambient);
  ambientLight.intensity = preset.ambientInt;
  sunLight.color.setHex(preset.sunColor);
  sunLight.intensity = preset.sunInt;
  sunLight.position.set(...preset.sunPos);

  if (worldData) {
    for (const lp of worldData.lampLights) lp.intensity = preset.lampIntensity;
    for (const wm of worldData.winMats) wm.emissiveIntensity = preset.id === 'night' ? 1.15 : preset.id === 'sunset' ? 0.55 : 0.15;
  }
  updateAssetGlowForTime(preset.id);

  el('btnTime').textContent = `${preset.icon} ${preset.label}`;
  persist();
}

function rebuildRiderMesh() {
  if (riderRig) scene.remove(riderRig.root);
  riderRig = createChibiRider(getDriver(save.currentDriver));
  riderRig.root.position.set(player.x, 0, player.z);
  riderRig.root.rotation.y = player.yaw;
  scene.add(riderRig.root);
}

function clearDynamicEntities() {
  enemies.forEach(e => scene.remove(e.mesh.root));
  ores.forEach(o => scene.remove(o.mesh.group));
  crates.forEach(c => scene.remove(c.mesh));
  drops.forEach(d => scene.remove(d.mesh));
  projectiles.forEach(p => scene.remove(p.mesh));
  rings.forEach(r => fxGroup.remove(r.mesh));
  enemies = [];
  ores = [];
  crates = [];
  drops = [];
  projectiles = [];
  rings = [];
}

async function enterZone(zoneId) {
  const z = getZone(zoneId);
  if (!z.isSafe && save.lv < z.reqLv && !save.devMode) {
    showToast(`🔒 ต้องมีอย่างน้อย LV ${z.reqLv} เพื่อเข้า "${z.name}"`);
    return;
  }

  const myToken = ++zoneLoadToken;
  isLoading = true;
  el('stageModal').classList.add('hidden');
  showLoadingOverlay(z);

  save.zone = z.id;
  currentBuilding = null;
  walkQueue = [];
  walkArrivalTab = null;
  clearDynamicEntities();
  clearWorldAssetInstances();
  if (worldData) scene.remove(worldData.group);

  let highestPct = 6;
  beginLoadBatch(({ doneModels, totalModels, doneTex, totalTex, pct }) => {
    if (myToken !== zoneLoadToken) return;
    highestPct = Math.max(highestPct, Math.min(96, pct));
    setLoadingUI(
      highestPct,
      `โมเดล 3D: ${doneModels}/${totalModels} • เท็กซ์เจอร์: ${doneTex}/${totalTex}`
    );
  });

  worldData = buildZoneWorld(z);
  scene.add(worldData.group);
  applyTimeOfDay(save.timeOfDay);

  player.x = 0;
  player.z = z.isSafe ? 14.5 : 11.5;
  player.yaw = Math.PI; // face north across Shibuya Scramble Crossing straight toward 13_Glass!
  if (riderRig) {
    const gy = worldData?.getGroundY ? worldData.getGroundY(player.x, player.z) : 0.02;
    riderRig.root.position.set(player.x, gy, player.z);
    riderRig.root.rotation.y = player.yaw;
  }
  camera.position.set(player.x, z.isSafe ? 16.4 : 13.8, player.z + (z.isSafe ? 14.0 : 11.2));
  camera.lookAt(player.x, 1.0, player.z - (z.isSafe ? 1.6 : 0.6));
  isDead = false;
  stageKills = 0;
  el('deadOverlay').classList.add('hidden');
  const navBar = el('cityNavBar');
  if (navBar) navBar.classList.toggle('hidden', !z.isSafe);

  if (z.isSafe) {
    player.hp = getDerived().maxHp;
  } else {
    for (let i = 0; i < 5; i++) spawnOre();
    for (let i = 0; i < 2; i++) spawnCrate();
    for (let i = 0; i < 4; i++) spawnEnemy(false);
  }
  spawnTimer = 2.4;
  persist();
  updateAllUI();

  // Wait for 100% of GLB models AND WebP textures in this zone to finish loading!
  await waitForLoadBatch(28000);
  if (myToken !== zoneLoadToken) return;

  // Re-apply time-of-day glow to all newly placed building instances & compile shaders cleanly
  applyTimeOfDay(save.timeOfDay);
  setLoadingUI(100, 'โหลดทรัพยากรครบ 100% พร้อมลุย!');
  renderer.render(scene, camera);
  await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
  if (myToken !== zoneLoadToken) return;

  isLoading = false;
  hideLoadingOverlay();
  sfx.warp();
  spawnRing(player.x, player.z, 0x38bdf8, 2.6);
  showToast(`${z.icon} ยินดีต้อนรับสู่: ${z.name}`);
}

function findSafeSpot(minDistFromPlayer = 4) {
  const half = worldData?.halfSize ?? WORLD_HALF;
  for (let tries = 0; tries < 25; tries++) {
    const x = (Math.random() - 0.5) * (half * 1.75);
    const z = (Math.random() - 0.5) * (half * 1.75);
    if (Math.hypot(x - player.x, z - player.z) < minDistFromPlayer) continue;
    const hitObs = worldData.obstacles.some(o => Math.hypot(x - o.x, z - o.z) < o.r + 1.4);
    if (!hitObs) return { x, z };
  }
  return { x: 4, z: -6 };
}

function spawnOre() {
  const z = getZone(save.zone);
  if (z.isSafe) return;
  const pool = ['scrap', 'bio'];
  if (z.id === 'bridge' || z.id === 'tower') pool.push('volt');
  if (z.id === 'tower') pool.push('gem');
  const kind = pool[Math.floor(Math.random() * pool.length)];
  const pos = findSafeSpot(4.5);
  const mesh = createOreMesh(MAT_META[kind].color);
  mesh.group.position.set(pos.x, 0, pos.z);
  scene.add(mesh.group);
  ores.push({ x: pos.x, z: pos.z, kind, hp: 2, mesh });
}

function spawnCrate() {
  const z = getZone(save.zone);
  if (z.isSafe) return;
  const pos = findSafeSpot(5);
  const mesh = createCrateMesh();
  mesh.position.set(pos.x, 0, pos.z);
  scene.add(mesh);
  crates.push({ x: pos.x, z: pos.z, hp: 2, mesh });
}

function spawnEnemy(isBoss = false) {
  const z = getZone(save.zone);
  if (z.isSafe) return;
  const pos = isBoss ? { x: 0, z: -10 } : findSafeSpot(7.5);
  const s = z.scale || 1;
  const kind = isBoss
    ? 'boss'
    : (z.id === 'bridge' || z.id === 'tower') && Math.random() > 0.62
      ? 'drone'
      : Math.random() > 0.48 ? 'beetle' : 'grunt';

  const base = {
    grunt: { hp: 46, atk: 7, spd: 3.1, r: 0.72 },
    beetle: { hp: 78, atk: 11, spd: 2.4, r: 0.85 },
    drone: { hp: 54, atk: 9, spd: 3.4, r: 0.72 },
    boss: { hp: 330, atk: 15, spd: 2.9, r: 1.35 }
  }[kind];

  const mesh = createEnemyMesh(kind, isBoss);
  mesh.root.position.set(pos.x, 0, pos.z);
  scene.add(mesh.root);

  enemies.push({
    kind,
    isBoss,
    name: isBoss ? z.bossName : kind,
    x: pos.x,
    z: pos.z,
    r: base.r,
    hp: Math.round(base.hp * s),
    maxHp: Math.round(base.hp * s),
    atk: Math.round(base.atk * s),
    spd: base.spd,
    cd: 1.0,
    hitFlash: 0,
    seed: Math.random() * 10,
    mesh
  });

  if (isBoss) {
    spawnRing(pos.x, pos.z, 0xf59e0b, 3.6);
    showToast(`⚠️ บอสปรากฏตัว: ${z.bossName}!`);
  }
}

function spawnRing(x, z, color, maxScale = 2.5) {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.72, 24),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.14, z);
  fxGroup.add(mesh);
  rings.push({ mesh, life: 0.36, maxLife: 0.36, maxScale });
}

function spawnDrop(x, z, kind, amt) {
  const mesh = createDropMesh(kind);
  mesh.position.set(x + (Math.random() - 0.5) * 0.8, 0.45, z + (Math.random() - 0.5) * 0.8);
  scene.add(mesh);
  drops.push({ x: mesh.position.x, z: mesh.position.z, kind, amt, life: 18, mesh });
}

function addPopup3D(x, y, z, text, color = '#ffffff') {
  const div = document.createElement('div');
  div.className = 'dmg-pop';
  div.textContent = text;
  div.style.color = color;
  el('popupLayer').appendChild(div);
  popups.push({ x, y, z, vy: 2.1, life: 0.75, maxLife: 0.75, el: div });
}

// ============================================================
// 4. COMBAT, LOOT, CRAFTING, GACHA
// ============================================================
function gainExp(amt) {
  if (save.lv >= MAX_LV) return;
  save.exp += amt;
  let up = false;
  while (save.lv < MAX_LV && save.exp >= expNeeded(save.lv)) {
    save.exp -= expNeeded(save.lv);
    save.lv += 1;
    save.sp += 3;
    save.crystals += 2;
    up = true;
  }
  if (save.lv >= MAX_LV) save.exp = 0;
  if (up) {
    player.hp = getDerived().maxHp;
    player.sp = 100;
    sfx.levelUp();
    spawnRing(player.x, player.z, 0xfacc15, 3.2);
    addPopup3D(player.x, 2.4, player.z, `LV ${save.lv}! +3SP +2💠`, '#facc15');
    showToast(save.lv >= MAX_LV ? '🎉 MAX LV 20! ปลดล็อกโหมด AUTO แล้ว!' : `🎉 เลเวลอัป LV ${save.lv}! (+3 SP, +2💠)`);
    persist();
    updateAllUI();
  }
}

function handleKill(e) {
  const z = getZone(save.zone);
  const s = z.scale || 1;
  save.kills += 1;
  stageKills += 1;
  if (e.isBoss) save.bossKills += 1;
  scene.remove(e.mesh.root);
  spawnRing(e.x, e.z, e.isBoss ? 0xf59e0b : 0xef4444, e.isBoss ? 3.5 : 1.8);

  spawnDrop(e.x, e.z, 'gold', Math.round((e.isBoss ? 68 : 9) * s));
  spawnDrop(e.x, e.z, 'exp', Math.round((e.isBoss ? 72 : 13) * s));
  if (e.isBoss) {
    spawnDrop(e.x, e.z, 'crystal', 4);
    spawnDrop(e.x, e.z, 'gem', 1);
  } else {
    if (Math.random() < 0.56) spawnDrop(e.x, e.z, 'scrap', 1);
    if (Math.random() < 0.36) spawnDrop(e.x, e.z, 'bio', 1);
    if ((z.id === 'bridge' || z.id === 'tower') && Math.random() < 0.4) spawnDrop(e.x, e.z, 'volt', 1);
    if (z.id === 'tower' && Math.random() < 0.22) spawnDrop(e.x, e.z, 'gem', 1);

    // Every 8 kills in a stage summons the Stage Boss!
    if (stageKills % 8 === 0 && !enemies.some(x => x.isBoss && x.hp > 0)) {
      spawnEnemy(true);
    }
  }
  persist();
}

function doAttack() {
  if (isLoading || isDead || player.atkCd > 0) return;
  if (nearStation && save.zone === 'tokyo') {
    triggerStation(nearStation);
    return;
  }
  const drv = getDriver(save.currentDriver);
  const d = getDerived();
  player.atkCd = 0.25 / (0.85 + drv.spdM * 0.16);
  player.atkTimer = 0.18;
  sfx.slash();

  const reach = 2.85;
  let hitAny = false;

  for (const e of enemies) {
    const dist = Math.hypot(e.x - player.x, e.z - player.z);
    if (dist < reach + e.r) {
      player.yaw = Math.atan2(e.x - player.x, e.z - player.z);
      const crit = Math.random() * 100 < d.crit;
      const dmg = Math.max(1, Math.round(d.atk * (crit ? 1.75 : 1) * (0.94 + Math.random() * 0.12)));
      e.hp -= dmg;
      e.hitFlash = 0.12;
      sfx.hit(crit);
      addPopup3D(e.x, 1.8, e.z, crit ? `${dmg}!` : `${dmg}`, crit ? '#facc15' : '#ffffff');
      hitAny = true;
      if (e.hp <= 0) handleKill(e);
    }
  }
  enemies = enemies.filter(e => e.hp > 0);

  for (const o of ores) {
    if (Math.hypot(o.x - player.x, o.z - player.z) < reach) {
      o.hp -= 1;
      sfx.hit(false);
      spawnRing(o.x, o.z, MAT_META[o.kind].color, 1.3);
      if (o.hp <= 0) {
        scene.remove(o.mesh.group);
        spawnDrop(o.x, o.z, o.kind, 1 + (Math.random() < 0.35 ? 1 : 0));
      }
    }
  }
  ores = ores.filter(o => o.hp > 0);

  for (const c of crates) {
    if (Math.hypot(c.x - player.x, c.z - player.z) < reach) {
      c.hp -= 1;
      sfx.hit(false);
      spawnRing(c.x, c.z, 0xfbbf24, 1.4);
      if (c.hp <= 0) {
        scene.remove(c.mesh);
        spawnDrop(c.x, c.z, 'gold', 30);
        if (Math.random() < 0.45) spawnDrop(c.x, c.z, 'crystal', 1);
        else spawnDrop(c.x, c.z, 'scrap', 2);
      }
    }
  }
  crates = crates.filter(c => c.hp > 0);

  if (hitAny) {
    player.sp = Math.min(100, player.sp + 11);
    shake = 0.08;
  }
}

let cutinTimer = 0;
function showCutin(title, sub, borderHex) {
  el('cutinTitle').textContent = title;
  el('cutinSub').textContent = sub;
  const b = el('cutinBanner');
  b.style.borderColor = `#${borderHex.toString(16).padStart(6, '0')}`;
  b.classList.remove('hidden');
  cutinTimer = 0.85;
}

function doSkill() {
  if (isLoading || isDead) return;
  if (player.sp < 100) {
    showToast(`⚡ เกจ SP ยังไม่เต็ม (${Math.floor(player.sp)}%)`);
    return;
  }
  const drv = getDriver(save.currentDriver);
  const d = getDerived();
  player.sp = 0;
  player.invuln = 0.8;
  shake = 0.28;
  sfx.henshin();
  spawnRing(player.x, player.z, drv.c.fx, 7.5);
  showCutin(drv.skill.toUpperCase() + '!', `${drv.name} • ${drv.belt}`, drv.c.eye);

  for (const e of enemies) {
    if (Math.hypot(e.x - player.x, e.z - player.z) < 7.8) {
      const dmg = Math.round(d.atk * 3.2);
      e.hp -= dmg;
      e.hitFlash = 0.16;
      addPopup3D(e.x, 2.2, e.z, `${dmg}!`, '#fde047');
      if (e.hp <= 0) handleKill(e);
    }
  }
  enemies = enemies.filter(e => e.hp > 0);
}

function usePotion() {
  if (isLoading) return;
  if (save.items.potion <= 0) return showToast('💊 ไม่มียา ไปคราฟต์เพิ่มได้ที่แท็บคราฟต์');
  const d = getDerived();
  if (player.hp >= d.maxHp) return;
  save.items.potion -= 1;
  const h = Math.round(d.maxHp * 0.55);
  player.hp = Math.min(d.maxHp, player.hp + h);
  sfx.heal();
  spawnRing(player.x, player.z, 0x10b981, 2.2);
  addPopup3D(player.x, 2.2, player.z, `+${h} HP`, '#34d399');
  persist();
  updateAllUI();
}

function equipDriver(id, isNew = false) {
  save.currentDriver = id;
  const drv = getDriver(id);
  rebuildRiderMesh();
  player.hp = getDerived().maxHp;
  sfx.henshin();
  spawnRing(player.x, player.z, drv.c.eye, 4.2);
  showCutin(isNew ? 'NEW HENSHIN!' : 'HENSHIN!', `${drv.name} • ${drv.belt}`, drv.c.armor);
  showToast(`✨ แปลงร่างเป็น ${drv.name}!`);
  persist();
  updateAllUI();
}

function triggerStation(st) {
  if (isLoading) return;
  const d = getDerived();
  const now = performance.now() / 1000;
  const cdLeft = (stationCds[st.id] || 0) - now;

  if (st.action === 'stageModal') {
    openStageModal();
    return;
  }
  if (st.action === 'heal') {
    player.hp = d.maxHp;
    player.sp = 100;
    sfx.heal();
    spawnRing(player.x, player.z, 0x10b981, 2.8);
    addPopup3D(player.x, 2.2, player.z, 'FULL HP & SP!', '#34d399');
    showToast('🍜 พักฟื้นที่คาเฟ่/ราเมน HP & SP เต็ม 100%!');
    if (st.tab) switchTab(st.tab, true);
    updateAllUI();
    return;
  }
  if (st.action === 'vending_speed') {
    if (save.gold < 15) return showToast('🪙 ทองไม่พอ! ตู้กดน้ำต้องใช้ 15G');
    save.gold -= 15;
    player.hp = Math.min(d.maxHp, player.hp + Math.round(d.maxHp * 0.5));
    player.sp = Math.min(100, player.sp + 40);
    activeBuffs.speed = Math.max(activeBuffs.speed, 60);
    sfx.pickup();
    spawnRing(player.x, player.z, 0x38bdf8, 2.4);
    addPopup3D(player.x, 2.2, player.z, '🥤 SPD +30% (60s)!', '#38bdf8');
    showToast('🥤 กดเครื่องดื่มไรเดอร์สำเร็จ! ฟื้นพลัง + บัฟวิ่งเร็ว +30% (60 วินาที)');
    persist();
    updateAllUI();
    return;
  }
  if (st.action === 'vending_coffee') {
    if (save.gold < 15) return showToast('🪙 ทองไม่พอ! ตู้กาแฟ/นมต้องใช้ 15G');
    save.gold -= 15;
    player.hp = Math.min(d.maxHp, player.hp + Math.round(d.maxHp * 0.4));
    player.sp = Math.min(100, player.sp + 60);
    activeBuffs.def = Math.max(activeBuffs.def, 60);
    sfx.heal();
    spawnRing(player.x, player.z, 0x14b8a6, 2.4);
    addPopup3D(player.x, 2.2, player.z, '☕ DEF +25% (60s)!', '#2dd4bf');
    showToast('☕ กาแฟร้อน/นมสดโตเกียว! เติม SP + บัฟป้องกัน DEF +25% (60 วินาที)');
    persist();
    updateAllUI();
    return;
  }
  if (st.action === 'ramen_buff') {
    if (save.gold < 25) return showToast('🪙 ทองไม่พอ! ชุดอาหารพิเศษต้องใช้ 25G');
    save.gold -= 25;
    activeBuffs.atk = Math.max(activeBuffs.atk, 90);
    player.hp = getDerived().maxHp;
    player.sp = 100;
    sfx.levelUp();
    spawnRing(player.x, player.z, 0xf97316, 2.8);
    addPopup3D(player.x, 2.3, player.z, '🍔 ATK +20% (90s)!', '#fb923c');
    showToast('🍔 อิ่มอร่อยเต็มพิกัด! HP/SP เต็ม + บัฟโจมตี ATK +20% (90 วินาที)');
    persist();
    updateAllUI();
    return;
  }
  if (st.action === 'conbini') {
    if (save.gold < 20) return showToast('🪙 ทองไม่พอ! ยาฟื้นพลังคอนบินิราคา 20G');
    save.gold -= 20;
    save.items.potion = (save.items.potion || 0) + 1;
    sfx.pickup();
    spawnRing(player.x, player.z, 0x22c55e, 2.2);
    addPopup3D(player.x, 2.2, player.z, '💊 ยาฟื้นพลัง +1!', '#4ade80');
    showToast(`🏪 ซื้อยาฟื้นพลังจากคอนบินิสำเร็จ! (ตอนนี้มี ${save.items.potion} ขวด)`);
    persist();
    updateAllUI();
    return;
  }
  if (st.action === 'arcade') {
    if (cdLeft > 0) return showToast(`🕹️ ตู้เกมกำลังรีเซ็ต รออีก ${Math.ceil(cdLeft)} วินาที`);
    stationCds[st.id] = now + 12;
    const jackpot = Math.random() < 0.22;
    save.gold += jackpot ? 45 : 20;
    player.sp = Math.min(100, player.sp + 25);
    if (jackpot) save.crystals += 1;
    sfx.gacha(jackpot);
    spawnRing(player.x, player.z, jackpot ? 0xfbbf24 : 0x38bdf8, jackpot ? 3.5 : 2.3);
    addPopup3D(player.x, 2.3, player.z, jackpot ? '🕹️ JACKPOT +45G +1💠!' : '🕹️ WIN! +20G +25%SP', jackpot ? '#fde047' : '#7dd3fc');
    showToast(jackpot ? '🎉 ชนะตู้เกม Card Battle แจ็กพอต! รับ +45G และ +1💠 คริสตัล!' : '🕹️ ชนะการ์ดแบตเทิล! รับ +20G และ +25% SP');
    persist();
    updateAllUI();
    return;
  }
  if (st.action === 'poster') {
    if (cdLeft <= 0) {
      stationCds[st.id] = now + 35;
      save.gold += 15;
      sfx.pickup();
      addPopup3D(player.x, 2.2, player.z, '🎬 ข่าวอีเว้น +15G!', '#fde047');
      persist();
      updateAllUI();
    }
    showCutin('EVENT: OVERLORD', 'ตู้กาชาอีเว้นการันตี SSR ครบ 30 โรล • ฟาร์มคริสตัลสายฟรีได้ทุกด่าน!', 0xfbbf24);
    showToast('🎬 โปสเตอร์อีเว้น: Golden Overlord & Crimson Eclipse เปิดอัญเชิญที่ลาน Summon!');
    return;
  }
  if (st.action === 'bike') {
    activeBuffs.speed = Math.max(activeBuffs.speed, 45);
    sfx.henshin();
    spawnRing(player.x, player.z, 0xef4444, 3.2);
    addPopup3D(player.x, 2.3, player.z, '🏍️ TURBO +30% SPD!', '#f87171');
    showToast('🏍️ บรื้นนน! เบิ้ลเครื่องมอเตอร์ไซค์ไรเดอร์ รับบัฟวิ่งเร็ว +30% (45 วินาที)!');
    updateHUD();
    return;
  }
  if (st.action === 'phone') {
    sfx.pickup();
    const today = new Date().toISOString().slice(0, 10);
    if (save.lastDaily !== today) {
      save.lastDaily = today;
      save.crystals += 3;
      spawnRing(player.x, player.z, 0xec4899, 2.8);
      addPopup3D(player.x, 2.3, player.z, '📞 สายด่วน +3💠 ฟรี!', '#f472b6');
      showToast('📞 รับสายจากฐานทัพไรเดอร์! ส่งเสบียงรายวัน +3💠 คริสตัลให้แล้ว!');
      persist();
      updateAllUI();
      return;
    }
    showToast('📞 สายด่วนไรเดอร์: กำลังเปิดแผนที่วาร์ปด่วนให้ครับ!');
    openStageModal();
    return;
  }
  if (st.action === 'alley_loot') {
    if (cdLeft > 0) return showToast(`📦 ลังซัพพลายในตรอกเพิ่งเก็บไป รอเติมอีก ${Math.ceil(cdLeft)} วินาที`);
    stationCds[st.id] = now + 30;
    save.gold += 25;
    save.mats.scrap += 1;
    save.mats.bio += 1;
    sfx.pickup();
    spawnRing(player.x, player.z, 0xfacc15, 2.4);
    addPopup3D(player.x, 2.2, player.z, '📦 +25G 🔩+1 🧬+1', '#fde047');
    showToast('📦 สำรวจตรอกโตเกียวเจอลังซัพพลาย! รับ +25G, 🔩เศษโลหะ +1, 🧬แกนชีวภาพ +1');
    persist();
    updateAllUI();
    return;
  }
  if (st.tab) {
    switchTab(st.tab, true);
  }
}

function hurtPlayer(raw) {
  if (player.invuln > 0 || godMode) return;
  const dmg = Math.max(2, Math.round(raw - getDerived().def * 0.55));
  player.hp -= dmg;
  player.invuln = 0.55;
  sfx.hurt();
  shake = 0.14;
  addPopup3D(player.x, 2.0, player.z, `-${dmg}`, '#f87171');
  if (player.hp <= 0) {
    player.hp = 0;
    isDead = true;
    el('deadOverlay').classList.remove('hidden');
  }
}

// ============================================================
// 5. UPDATE LOOP (60fps 3D) + BUILDING OCCLUSION SEE-THROUGH
// ============================================================
const keys = {};
const joy = { active: false, dx: 0, dy: 0, id: null };

// Reusable math objects for zero-GC camera-to-player occlusion tests
const _occRay = new THREE.Ray();
const _occBox = new THREE.Box3();
const _occTarget = new THREE.Vector3();
const _occDir = new THREE.Vector3();
const _occHit = new THREE.Vector3();
const _occSampleOffsets = [
  [0, 0.25, 0],
  [0, 1.35, 0],
  [0, 2.35, 0],
  [-1.35, 1.15, 0],
  [1.35, 1.15, 0],
  [0, 1.15, -0.95],
  [0, 1.15, 0.95]
];

function updateOcclusion(dt) {
  if (!worldData || !worldData.occluders || worldData.occluders.length === 0) {
    if (riderRig?.setXray) riderRig.setXray(0, dt, clockTime);
    return;
  }

  let anyOccluded = false;
  for (const occ of worldData.occluders) {
    const b = occ.worldBox;
    if (!b || b.isEmpty()) continue;

    // Slight horizontal padding so buildings begin fading smoothly BEFORE clipping the Rider
    _occBox.copy(b);
    _occBox.min.x -= 0.65;
    _occBox.max.x += 0.65;
    _occBox.min.z -= 0.65;
    _occBox.max.z += 0.65;

    let hit = false;

    // 1. Wide 7-point volumetric camera-to-Rider sightline ray test
    for (let i = 0; i < _occSampleOffsets.length; i++) {
      const [ox, oy, oz] = _occSampleOffsets[i];
      _occTarget.set(player.x + ox, oy, player.z + oz);
      _occDir.subVectors(_occTarget, camera.position);
      const distToRider = _occDir.length();
      if (distToRider < 0.01) continue;
      _occDir.divideScalar(distToRider);
      _occRay.set(camera.position, _occDir);
      if (_occRay.intersectBox(_occBox, _occHit)) {
        const hitDist = _occHit.distanceTo(camera.position);
        if (hitDist < distToRider - 0.15) {
          hit = true;
          break;
        }
      }
    }

    // 2. South-facing tall building projection & close-proximity guard (using exact Box3 .min.x/.max.x/.min.z/.max.z!)
    if (!hit) {
      const bH = b.max.y - b.min.y;
      const proxMargin = 2.0;
      const huggingWall =
        player.x >= b.min.x - proxMargin &&
        player.x <= b.max.x + proxMargin &&
        player.z >= b.min.z - proxMargin &&
        player.z <= b.max.z + proxMargin;

      // Building sits between player and camera (south of player, z > player.z) and towers over the sightline
      const southScreenBlock =
        bH > 3.5 &&
        b.max.z > player.z - 0.5 &&
        b.min.z < camera.position.z - 1.0 &&
        player.x >= b.min.x - 2.6 &&
        player.x <= b.max.x + 2.6 &&
        (b.min.z - player.z) < Math.min(11.5, bH * 0.72);

      if (huggingWall || southScreenBlock) {
        hit = true;
      }
    }

    if (hit) anyOccluded = true;

    const targetFade = hit ? 1 : 0;
    const prevFade = occ.fade || 0;
    const nextFade = prevFade + (targetFade - prevFade) * Math.min(1, dt * 11.0);
    occ.fade = nextFade;

    const prevFading = prevFade > 0.02;
    const isFading = nextFade > 0.02;
    if (Math.abs(nextFade - prevFade) > 0.002 || isFading !== prevFading) {
      for (const m of occ.mats) {
        const origOpacity = m.userData?.origOpacity ?? 1;
        const origTransparent = m.userData?.origTransparent ?? false;
        const origDepthWrite = m.userData?.origDepthWrite ?? true;
        if (isFading) {
          if (!m.transparent) {
            m.transparent = true;
            m.needsUpdate = true;
          }
          m.depthWrite = false;
          m.opacity = origOpacity * (1 - nextFade * 0.90);
        } else {
          if (m.transparent !== origTransparent) {
            m.transparent = origTransparent;
            m.needsUpdate = true;
          }
          m.depthWrite = origDepthWrite;
          m.opacity = origOpacity;
        }
      }
    }
  }

  if (riderRig?.setXray) {
    riderRig.setXray(anyOccluded ? 1 : 0, dt, clockTime);
  }
}

function resolveObstaclePush(ent, r) {
  if (!worldData) return;
  for (const o of worldData.obstacles) {
    const dx = ent.x - o.x;
    const dz = ent.z - o.z;
    const dist = Math.hypot(dx, dz);
    const minD = o.r + r;
    if (dist < minD && dist > 0.001) {
      ent.x = o.x + (dx / dist) * minD;
      ent.z = o.z + (dz / dist) * minD;
    }
  }
  if (worldData.boxObstacles) {
    for (const b of worldData.boxObstacles) {
      const cx = Math.max(b.minX, Math.min(ent.x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(ent.z, b.maxZ));
      const dx = ent.x - cx;
      const dz = ent.z - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          ent.x = cx + (dx / dist) * r;
          ent.z = cz + (dz / dist) * r;
        } else {
          const pL = Math.abs(ent.x - b.minX);
          const pR = Math.abs(b.maxX - ent.x);
          const pT = Math.abs(ent.z - b.minZ);
          const pB = Math.abs(b.maxZ - ent.z);
          const m = Math.min(pL, pR, pT, pB);
          if (m === pL) ent.x = b.minX - r;
          else if (m === pR) ent.x = b.maxX + r;
          else if (m === pT) ent.z = b.minZ - r;
          else ent.z = b.maxZ + r;
        }
      }
    }
  }
  const half = worldData.halfSize ?? WORLD_HALF;
  ent.x = Math.max(-half + 1, Math.min(half - 1, ent.x));
  ent.z = Math.max(-half + 1, Math.min(half - 1, ent.z));
}

function startCityAutoWalk(buildingId) {
  if (isLoading || save.zone !== 'tokyo' || !worldData) return;
  const target = worldData.buildings.find(b => b.id === buildingId);
  if (!target) return;

  const CROSSWALK_ZS = [-15.5, -4.5, 4.1, 13.9, 26.5];
  const nearestCrosswalkZ = z => CROSSWALK_ZS.reduce((best, cz) => (Math.abs(cz - z) < Math.abs(best - z) ? cz : best), CROSSWALK_ZS[0]);

  const entryZ = target.entryZ ?? target.cz;
  const pts = [];
  const sameSide =
    Math.abs(player.x) > 4.6 &&
    Math.abs(player.x) < 19.5 &&
    Math.abs(target.cx) > 4.6 &&
    Math.sign(player.x) === Math.sign(target.cx);

  if (sameSide) {
    // Both on the same East/West promenade: glide straight down the clear sidewalk lane (x = ±8.8)!
    const laneX = Math.sign(target.cx) * 8.8;
    pts.push({ x: laneX, z: player.z });
    pts.push({ x: laneX, z: target.cz });
    pts.push({ x: target.cx, z: target.cz });
  } else {
    // 1. Exit current sidewalk/alley cleanly via open crosswalk onto central avenue (x = 0)
    if (Math.abs(player.x) > 19.5) {
      pts.push({ x: player.x, z: 9.0 });
      pts.push({ x: 0, z: 9.0 });
    } else if (Math.abs(player.x) > 4.6) {
      const laneX = Math.sign(player.x) * 8.8;
      const exitZ = nearestCrosswalkZ(player.z);
      pts.push({ x: laneX, z: player.z });
      pts.push({ x: laneX, z: exitZ });
      pts.push({ x: 0, z: exitZ });
    }

    // 2. Travel down central Tokyo Avenue (x = 0) to the target's open crosswalk!
    const lastZ = pts.length ? pts[pts.length - 1].z : player.z;
    if (Math.abs(entryZ - lastZ) > 1.5) {
      pts.push({ x: 0, z: entryZ });
    }

    // 3. Turn cleanly onto the target sidewalk lane, then glide right to the station!
    if (Math.abs(target.cx) > 4.6) {
      const destLaneX = Math.sign(target.cx) * 8.8;
      pts.push({ x: destLaneX, z: entryZ });
      if (Math.abs(target.cz - entryZ) > 1.2) {
        pts.push({ x: destLaneX, z: target.cz });
      }
    }
    pts.push({ x: target.cx, z: target.cz });
  }

  walkQueue = pts;
  walkArrivalTab = target.tab ?? null;
  showToast(`🚶 กำลังเดินไปยัง ${target.icon} ${target.name}...`);
}

function update(dt) {
  clockTime += dt;
  if (isLoading) {
    updateHUD();
    return;
  }

  // Tick down active Tokyo city buffs
  if (activeBuffs.speed > 0) activeBuffs.speed = Math.max(0, activeBuffs.speed - dt);
  if (activeBuffs.atk > 0) activeBuffs.atk = Math.max(0, activeBuffs.atk - dt);
  if (activeBuffs.def > 0) activeBuffs.def = Math.max(0, activeBuffs.def - dt);

  if (shake > 0) shake -= dt;
  if (player.atkCd > 0) player.atkCd -= dt;
  if (player.atkTimer > 0) player.atkTimer -= dt;
  if (player.invuln > 0) player.invuln -= dt;
  if (cutinTimer > 0) {
    cutinTimer -= dt;
    if (cutinTimer <= 0) el('cutinBanner').classList.add('hidden');
  }

  // Animate World Stations, Ores & Tokyo Boulevard Citizens/Petals
  if (worldData) {
    for (const st of worldData.stations) {
      if (st.mesh?.glowRing) st.mesh.glowRing.rotation.z += dt * 1.4;
      if (st.mesh?.prop) st.mesh.prop.rotation.y += dt * 1.1;
    }
    if (worldData.updateWorld) {
      currentBuilding = worldData.updateWorld(clockTime, dt, player.x, player.z);
    }
  }
  indoorLight.intensity = 0;

  for (const o of ores) {
    o.mesh.crystal.rotation.y += dt * 1.8;
    o.mesh.crystal.position.y = 0.82 + Math.sin(clockTime * 3 + o.x) * 0.08;
  }

  if (!isDead) {
    const z = getZone(save.zone);
    const d = getDerived();

    let mx = joy.dx + ((keys.right ? 1 : 0) - (keys.left ? 1 : 0));
    let mz = joy.dy + ((keys.down ? 1 : 0) - (keys.up ? 1 : 0));

    // Cancel city auto-walk immediately if user touches joystick or keyboard!
    let isCityJogging = false;
    if (Math.hypot(mx, mz) > 0.1 || joy.active) {
      walkQueue = [];
      walkArrivalTab = null;
    } else if (walkQueue.length > 0) {
      isCityJogging = true;
      const wp = walkQueue[0];
      const dx = wp.x - player.x;
      const dz = wp.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.8) {
        walkQueue.shift();
        if (walkQueue.length === 0 && walkArrivalTab) {
          if (walkArrivalTab === 'stageModal') openStageModal();
          else switchTab(walkArrivalTab, true);
          walkArrivalTab = null;
        }
      } else {
        mx = dx / dist;
        mz = dz / dist;
      }
    }

    // AUTO Mode (Unlocked ONLY at MAX LV 20 or DEV!)
    if (autoPlay && isAutoUnlocked() && !z.isSafe) {
      if (enemies.length > 0) {
        let best = enemies[0], minD = 999;
        for (const e of enemies) {
          const dist = Math.hypot(e.x - player.x, e.z - player.z);
          if (dist < minD) { minD = dist; best = e; }
        }
        if (minD > 2.2) { mx = (best.x - player.x) / minD; mz = (best.z - player.z) / minD; }
        else { mx = 0; mz = 0; doAttack(); }
        if (player.sp >= 100 && minD < 6.5) doSkill();
      } else if (ores.length > 0) {
        const o = ores[0];
        const dist = Math.hypot(o.x - player.x, o.z - player.z);
        if (dist > 2.0) { mx = (o.x - player.x) / dist; mz = (o.z - player.z) / dist; }
        else doAttack();
      } else if (crates.length > 0) {
        const c = crates[0];
        const dist = Math.hypot(c.x - player.x, c.z - player.z);
        if (dist > 2.0) { mx = (c.x - player.x) / dist; mz = (c.z - player.z) / dist; }
        else doAttack();
      }
      if (player.hp < d.maxHp * 0.35 && save.items.potion > 0) usePotion();
    }

    const len = Math.hypot(mx, mz);
    player.moving = len > 0.08;
    if (player.moving) {
      mx /= Math.max(1, len);
      mz /= Math.max(1, len);
      const moveSpd = d.speed * (isCityJogging ? 1.45 : 1);
      player.x += mx * moveSpd * dt;
      player.z += mz * moveSpd * dt;
      const targetYaw = Math.atan2(mx, mz);
      let diff = targetYaw - player.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      player.yaw += diff * Math.min(1, dt * 14);
      player.anim += dt * 13;
    }
    resolveObstaclePush(player, 0.54);

    // Animate 3D Chibi Rider (with exact road vs sidewalk elevation!)
    if (riderRig) {
      const groundY = worldData?.getGroundY ? worldData.getGroundY(player.x, player.z) : 0.02;
      riderRig.root.position.set(player.x, groundY, player.z);
      riderRig.root.rotation.y = player.yaw;
      riderRig.root.visible = !(player.invuln > 0 && Math.floor(clockTime * 18) % 2 === 0);

      const swing = player.moving ? Math.sin(player.anim) : 0;
      riderRig.leftLeg.rotation.x = swing * 0.65;
      riderRig.rightLeg.rotation.x = -swing * 0.65;
      riderRig.body.position.y = player.moving ? Math.abs(Math.sin(player.anim)) * 0.14 : Math.sin(clockTime * 3.5) * 0.04;
      riderRig.scarfPivot.rotation.x = 0.25 + (player.moving ? 0.35 : 0) + Math.sin(clockTime * 9) * 0.15;
      if (riderRig.halo) riderRig.halo.rotation.z += dt * 1.6;

      if (player.atkTimer > 0) {
        const p = 1 - player.atkTimer / 0.18;
        riderRig.rightArm.rotation.x = -1.7 + p * 1.2;
        riderRig.slashArc.visible = true;
        riderRig.slashArc.rotation.z = -Math.PI * 0.7 + p * Math.PI * 0.5;
      } else {
        riderRig.rightArm.rotation.x = -swing * 0.45;
        riderRig.leftArm.rotation.x = swing * 0.45;
        riderRig.slashArc.visible = false;
      }
    }

    // Station proximity prompt
    nearStation = null;
    if (worldData) {
      let bestDist = 999;
      for (const st of worldData.stations) {
        const sd = Math.hypot(st.x - player.x, st.z - player.z);
        if (sd < st.r && sd < bestDist) {
          bestDist = sd;
          nearStation = st;
          if (st.action === 'heal' && (player.hp < d.maxHp || player.sp < 100)) {
            player.hp = d.maxHp;
            player.sp = 100;
            sfx.heal();
            addPopup3D(player.x, 2.2, player.z, 'HP & SP เต็ม!', '#34d399');
          }
        }
      }
    }
    const iBtn = el('btnInteract');
    if (nearStation) {
      iBtn.classList.remove('hidden');
      iBtn.textContent = `${nearStation.icon} ${nearStation.label}`;
    } else {
      iBtn.classList.add('hidden');
    }

    // Spawning in Combat Stages
    if (!z.isSafe) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        if (enemies.length < 6) spawnEnemy(false);
        if (ores.length < 5 && Math.random() < 0.5) spawnOre();
        if (crates.length < 2 && Math.random() < 0.3) spawnCrate();
        spawnTimer = 2.6;
      }
    }

    // Update Enemies
    for (const e of enemies) {
      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        e.mesh.mainMat.emissive.setHex(e.hitFlash > 0 ? 0xffffff : 0x000000);
        e.mesh.mainMat.emissiveIntensity = e.hitFlash > 0 ? 0.8 : 0;
      }
      const dx = player.x - e.x;
      const dz = player.z - e.z;
      const dist = Math.hypot(dx, dz);
      const stopR = e.kind === 'drone' ? 7.2 : e.r + 0.9;
      if (dist > stopR) {
        e.x += (dx / Math.max(0.01, dist)) * e.spd * dt;
        e.z += (dz / Math.max(0.01, dist)) * e.spd * dt;
        resolveObstaclePush(e, e.r);
      }
      e.mesh.root.position.set(e.x, 0, e.z);
      e.mesh.root.rotation.y = Math.atan2(dx, dz);
      e.mesh.body.position.y = Math.sin(clockTime * 6 + e.seed) * 0.08;

      e.cd -= dt;
      if (e.cd <= 0 && dist <= stopR + 1.2) {
        if (e.kind === 'drone') {
          const pMesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.22, 8, 6),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
          );
          pMesh.position.set(e.x, 1.0, e.z);
          scene.add(pMesh);
          const spd = 8.6;
          projectiles.push({ x: e.x, z: e.z, vx: (dx / Math.max(0.01, dist)) * spd, vz: (dz / Math.max(0.01, dist)) * spd, dmg: e.atk, life: 2.6, mesh: pMesh });
          e.cd = 1.75;
        } else {
          hurtPlayer(e.atk);
          e.cd = e.isBoss ? 1.05 : 1.25;
        }
      }
    }

    // Update Projectiles (obstacles block projectiles!)
    for (const p of projectiles) {
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.life -= dt;
      p.mesh.position.set(p.x, 1.0, p.z);
      const hitWall = worldData.obstacles.some(o => Math.hypot(p.x - o.x, p.z - o.z) < o.r);
      if (hitWall) p.life = 0;
      else if (Math.hypot(p.x - player.x, p.z - player.z) < 0.78) {
        hurtPlayer(p.dmg);
        p.life = 0;
      }
      if (p.life <= 0) scene.remove(p.mesh);
    }
    projectiles = projectiles.filter(p => p.life > 0);

    // Update 3D Drops (auto magnet!)
    for (const dr of drops) {
      dr.life -= dt;
      dr.mesh.rotation.y += dt * 3;
      dr.mesh.position.y = 0.45 + Math.sin(clockTime * 6 + dr.x) * 0.12;
      const dx = player.x - dr.x;
      const dz = player.z - dr.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 4.8) {
        dr.x += (dx / Math.max(0.01, dist)) * 10.5 * dt;
        dr.z += (dz / Math.max(0.01, dist)) * 10.5 * dt;
        dr.mesh.position.x = dr.x;
        dr.mesh.position.z = dr.z;
      }
      if (dist < 0.95) {
        dr.life = 0;
        sfx.pickup();
        if (dr.kind === 'gold') { save.gold += dr.amt; addPopup3D(player.x, 2.0, player.z, `+${dr.amt}G`, '#facc15'); }
        else if (dr.kind === 'exp') gainExp(dr.amt);
        else if (dr.kind === 'crystal') { save.crystals += dr.amt; addPopup3D(player.x, 2.3, player.z, `💠+${dr.amt}`, '#38bdf8'); }
        else {
          save.mats[dr.kind] = (save.mats[dr.kind] || 0) + dr.amt;
          addPopup3D(player.x, 2.2, player.z, `${MAT_META[dr.kind].icon}+${dr.amt}`, '#67e8f9');
        }
        persist();
      }
      if (dr.life <= 0) scene.remove(dr.mesh);
    }
    drops = drops.filter(dr => dr.life > 0);
  }

  // Shockwave Rings
  for (const r of rings) {
    r.life -= dt;
    const p = 1 - Math.max(0, r.life / r.maxLife);
    r.mesh.scale.setScalar(1 + p * r.maxScale);
    r.mesh.material.opacity = Math.max(0, 1 - p);
    if (r.life <= 0) fxGroup.remove(r.mesh);
  }
  rings = rings.filter(r => r.life > 0);

  // Locked Top-Down Angled 3D Camera (Wider Tokyo urban vista so packed buildings flank both sides!)
  const sx = shake > 0 ? (Math.random() - 0.5) * 0.45 : 0;
  const sz = shake > 0 ? (Math.random() - 0.5) * 0.45 : 0;
  const wantCamY = currentBuilding ? 11.0 : (save.zone === 'tokyo' ? 16.4 : 13.8);
  const wantCamZOff = currentBuilding ? 8.6 : (save.zone === 'tokyo' ? 14.0 : 11.2);
  const targetCamX = player.x + sx;
  const targetCamZ = player.z + wantCamZOff + sz;
  camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 8);
  camera.position.y += (wantCamY - camera.position.y) * Math.min(1, dt * 6);
  camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, dt * 8);
  camera.lookAt(player.x, 1.0, player.z - (save.zone === 'tokyo' ? 1.6 : 0.6));

  // Fade occluding buildings & reveal Rider X-ray silhouette when behind/near structures!
  updateOcclusion(dt);

  // Keep Directional Shadow Box centered on Player
  sunLight.target.position.set(player.x, 0, player.z);
  const preset = TIME_PRESETS[save.timeOfDay] || TIME_PRESETS.day;
  sunLight.position.set(player.x + preset.sunPos[0], preset.sunPos[1], player.z + preset.sunPos[2]);

  // Project Floating Damage Popups onto 2D overlay
  const projVec = new THREE.Vector3();
  const cw = host.clientWidth || 400;
  const ch = host.clientHeight || 320;
  for (const pp of popups) {
    pp.life -= dt;
    pp.y += pp.vy * dt;
    projVec.set(pp.x, pp.y, pp.z).project(camera);
    const sx2 = (projVec.x * 0.5 + 0.5) * cw;
    const sy2 = (-projVec.y * 0.5 + 0.5) * ch;
    pp.el.style.left = `${sx2}px`;
    pp.el.style.top = `${sy2}px`;
    pp.el.style.opacity = Math.max(0, pp.life / pp.maxLife);
    if (pp.life <= 0) pp.el.remove();
  }
  popups = popups.filter(pp => pp.life > 0);

  updateHUD();
}

// ============================================================
// 6. UI SYNC, STAGE MODAL, CRAFT, GACHA, DEV
// ============================================================
let toastTimer = null;
function showToast(msg) {
  const t = el('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 3000);
}

const canAfford = c =>
  save.gold >= (c.gold || 0) &&
  save.mats.scrap >= (c.scrap || 0) &&
  save.mats.bio >= (c.bio || 0) &&
  save.mats.volt >= (c.volt || 0) &&
  save.mats.gem >= (c.gem || 0);

const spend = c => {
  save.gold -= (c.gold || 0);
  save.mats.scrap -= (c.scrap || 0);
  save.mats.bio -= (c.bio || 0);
  save.mats.volt -= (c.volt || 0);
  save.mats.gem -= (c.gem || 0);
};

const costText = c => [
  c.gold ? `🪙${c.gold}` : '',
  c.scrap ? `🔩${c.scrap}` : '',
  c.bio ? `🧬${c.bio}` : '',
  c.volt ? `⚡${c.volt}` : '',
  c.gem ? `💎${c.gem}` : ''
].filter(Boolean).join(' ');

function hexCss(hex) { return `#${hex.toString(16).padStart(6, '0')}`; }

function updateHUD() {
  const d = getDerived();
  const drv = getDriver(save.currentDriver);
  const z = getZone(save.zone);
  el('hdrName').textContent = drv.name;
  el('hdrDot').style.background = hexCss(drv.c.armor);
  el('hdrDot').style.boxShadow = `0 0 8px ${hexCss(drv.c.eye)}`;
  el('hdrDevBadge').classList.toggle('hidden', !save.devMode);
  el('hdrLv').textContent = save.lv >= MAX_LV ? 'MAX LV 20' : `LV ${save.lv}/${MAX_LV}`;
  el('hdrGold').textContent = `${save.gold}G`;
  el('hdrCrystal').textContent = `💠${save.crystals}`;

  el('hudZone').textContent = currentBuilding
    ? `${currentBuilding.icon} ${currentBuilding.name}`
    : `${z.icon} ${z.name}`;

  const bp = el('buffPill');
  if (bp) {
    const parts = [];
    if (activeBuffs.speed > 0) parts.push(`⚡SPD ${Math.ceil(activeBuffs.speed)}s`);
    if (activeBuffs.atk > 0) parts.push(`🔥ATK ${Math.ceil(activeBuffs.atk)}s`);
    if (activeBuffs.def > 0) parts.push(`🛡️DEF ${Math.ceil(activeBuffs.def)}s`);
    if (parts.length) {
      bp.textContent = parts.join(' • ');
      bp.classList.remove('hidden');
    } else {
      bp.classList.add('hidden');
    }
  }

  el('hudHpText').textContent = `${Math.max(0, Math.round(player.hp))}/${d.maxHp}`;
  el('hudHpBar').style.width = `${Math.max(0, Math.min(100, (player.hp / d.maxHp) * 100))}%`;
  el('hudSpText').textContent = `${Math.floor(player.sp)}%`;
  el('hudSpBar').style.width = `${Math.min(100, player.sp)}%`;
  el('hudExpBar').style.width = save.lv >= MAX_LV ? '100%' : `${Math.min(100, (save.exp / expNeeded(save.lv)) * 100)}%`;

  el('ctlHealCnt').textContent = save.items.potion;
  el('ctlSkill').style.opacity = player.sp >= 100 ? '1' : '0.62';

  const ab = el('btnAuto');
  if (!isAutoUnlocked()) {
    ab.textContent = '🔒 AUTO (LV20)';
    ab.className = 'icon-btn locked';
  } else {
    ab.textContent = autoPlay ? '🤖 AUTO: ON' : '🤖 AUTO: OFF';
    ab.className = autoPlay ? 'icon-btn auto-on' : 'icon-btn';
  }

  const boss = enemies.find(e => e.isBoss);
  if (boss) {
    el('bossHud').classList.remove('hidden');
    el('bossName').textContent = boss.name;
    el('bossHpText').textContent = `${Math.max(0, boss.hp)}/${boss.maxHp}`;
    el('bossHpBar').style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
  } else {
    el('bossHud').classList.add('hidden');
  }
}

function openStageModal() {
  el('stageList').innerHTML = ZONES.map(z => {
    const locked = !z.isSafe && save.lv < z.reqLv && !save.devMode;
    const here = save.zone === z.id;
    return `
      <div class="row-card ${here ? 'active-driver' : ''}">
        <div class="row-main">
          <div class="row-title">${z.icon} ${z.name} ${here ? '<span class="tag-sr">อยู่ตอนนี้</span>' : ''}</div>
          <div class="row-sub">${z.desc}</div>
          <div class="row-sub">ดรอป: ${z.drops} ${z.bossName ? `• บอส: <b>${z.bossName}</b>` : ''}</div>
        </div>
        <button data-warp-id="${z.id}" class="small-btn ${here ? 'green' : locked ? 'dim' : 'go'}">
          ${here ? 'อยู่ที่นี่' : locked ? `LV ${z.reqLv}` : 'วาร์ป!'}
        </button>
      </div>`;
  }).join('');
  document.querySelectorAll('[data-warp-id]').forEach(b => {
    b.onclick = () => enterZone(b.getAttribute('data-warp-id'));
  });
  el('stageModal').classList.remove('hidden');
}

function updateAllUI() {
  updateHUD();
  el('matStrip').innerHTML = `<span>🔩${save.mats.scrap}</span><span>🧬${save.mats.bio}</span><span>⚡${save.mats.volt}</span><span>💎${save.mats.gem}</span>`;
  el('gachaBal').textContent = save.crystals;
  el('gachaPity').textContent = save.pity;
  el('statSp').textContent = save.sp;
  el('spBadge').textContent = save.sp;
  el('spBadge').classList.toggle('hidden', save.sp <= 0);

  const d = getDerived();
  el('dHp').textContent = d.maxHp;
  el('dAtk').textContent = d.atk;
  el('dDef').textContent = d.def;
  el('dCrit').textContent = `${d.crit}%`;

  // Craft items
  el('craftItemsGrid').innerHTML = CRAFT_ITEMS.map(it => {
    const ok = canAfford(it.cost);
    return `
      <div class="item-card">
        <div class="item-title"><span>${it.icon} ${it.name}</span><span>x${save.items[it.id] || 0}</span></div>
        <div class="item-desc">${it.desc}</div>
        <div class="item-cost">${costText(it.cost)}</div>
        <button data-ci="${it.id}" class="small-btn ${ok ? 'go' : 'dim'}">${ok ? 'สร้าง' : 'ไม่พอ'}</button>
      </div>`;
  }).join('');

  // Craft drivers
  el('craftDriversList').innerHTML = DRIVERS.filter(x => x.source === 'craft' && x.id !== 'hopper').map(dr => {
    const own = save.unlockedDrivers.includes(dr.id);
    const lvOk = save.lv >= dr.reqLv || save.devMode;
    const ok = !own && lvOk && canAfford(dr.cost);
    return `
      <div class="row-card">
        <div class="row-swatch" style="background:${hexCss(dr.c.armor)};box-shadow:inset 0 0 0 3px ${hexCss(dr.c.eye)}"></div>
        <div class="row-main">
          <div class="row-title">${dr.belt} <small>(LV ${dr.reqLv})</small></div>
          <div class="row-sub">${dr.name} • ATK x${dr.atkM} • ${costText(dr.cost)}</div>
        </div>
        <button data-cd="${dr.id}" class="small-btn ${own ? 'green' : ok ? 'gold' : 'dim'}">${own ? 'มีแล้ว' : ok ? 'สร้าง!' : !lvOk ? `LV${dr.reqLv}` : 'ไม่พอ'}</button>
      </div>`;
  }).join('');

  // Gacha pool
  el('gachaPoolList').innerHTML = DRIVERS.filter(x => x.source === 'gacha').map(dr => `
    <div class="row-card">
      <div class="row-swatch" style="background:${hexCss(dr.c.armor)};box-shadow:inset 0 0 0 3px ${hexCss(dr.c.eye)}"></div>
      <div class="row-main">
        <div class="row-title"><span class="${dr.rarity === 'SSR' ? 'tag-ssr' : 'tag-sr'}">${dr.rarity}</span> ${dr.name}</div>
        <div class="row-sub">${dr.thai} • ATK x${dr.atkM}</div>
      </div>
      <span class="row-sub">${save.unlockedDrivers.includes(dr.id) ? '✓ มีแล้ว' : 'ลิมิเต็ด'}</span>
    </div>`).join('');

  // Drivers list
  el('driversList').innerHTML = DRIVERS.map(dr => {
    const own = save.unlockedDrivers.includes(dr.id);
    const act = save.currentDriver === dr.id;
    const stars = save.driverStars[dr.id] || 0;
    return `
      <div class="row-card ${act ? 'active-driver' : ''}">
        <div class="row-swatch" style="background:${hexCss(dr.c.armor)};opacity:${own ? 1 : 0.35};box-shadow:inset 0 0 0 3px ${hexCss(dr.c.eye)}"></div>
        <div class="row-main">
          <div class="row-title">
            ${dr.name}
            ${dr.source === 'gacha' ? `<span class="${dr.rarity === 'SSR' ? 'tag-ssr' : 'tag-sr'}">EVENT</span>` : ''}
            ${own ? `<span style="color:#fbbf24">${'★'.repeat(Math.min(5, stars))}</span>` : ''}
          </div>
          <div class="row-sub">${dr.belt} • ATK x${dr.atkM} • ${dr.skill}</div>
        </div>
        <button data-eq="${dr.id}" class="small-btn ${act ? 'green' : own ? 'go' : 'dim'}">${act ? 'ใช้อยู่' : own ? 'แปลงร่าง' : dr.source === 'gacha' ? 'กาชา' : 'ล็อก'}</button>
      </div>`;
  }).join('');

  // Stats
  const sDefs = [
    { k: 'hp', n: '❤️ HP พลังชีวิต', d: '+26 Max HP' },
    { k: 'atk', n: '⚔️ ATK พลังโจมตี', d: '+5 ATK' },
    { k: 'def', n: '🛡️ DEF ป้องกัน', d: '+2.5 DEF' },
    { k: 'spd', n: '⚡ SPD ความเร็ว/คริ', d: '+Speed & +3% Crit' }
  ];
  el('statsList').innerHTML = sDefs.map(s => `
    <div class="row-card">
      <div class="row-main">
        <div class="row-title">${s.n} (Lv.${save.stats[s.k]})</div>
        <div class="row-sub">${s.d}</div>
      </div>
      <button data-up="${s.k}" class="small-btn ${save.sp > 0 ? 'gold' : 'dim'}">+1</button>
    </div>`).join('');

  // Missions
  const today = new Date().toISOString().slice(0, 10);
  el('btnDaily').textContent = save.lastDaily === today ? 'รับแล้ววันนี้' : 'รับฟรี +3💠';
  el('btnDaily').style.opacity = save.lastDaily === today ? '0.5' : '1';
  el('missionList').innerHTML = MISSIONS.map(m => {
    const done = m.check(save);
    const claimed = save.claimedMissions.includes(m.id);
    return `
      <div class="row-card">
        <div class="row-main">
          <div class="row-title">${m.label}</div>
          <div class="row-sub">${m.prog(save)} • รางวัล 💠+${m.reward}</div>
        </div>
        <button data-ms="${m.id}" class="small-btn ${claimed ? 'green' : done ? 'gold' : 'dim'}">${claimed ? 'รับแล้ว' : done ? 'รับ!' : 'ยังไม่ครบ'}</button>
      </div>`;
  }).join('');

  // Wire dynamic handlers
  document.querySelectorAll('[data-ci]').forEach(b => b.onclick = () => {
    const it = CRAFT_ITEMS.find(x => x.id === b.getAttribute('data-ci'));
    if (!it || !canAfford(it.cost)) return;
    spend(it.cost);
    save.items[it.id] = (save.items[it.id] || 0) + 1;
    save.crafts += 1;
    sfx.heal();
    showToast(`${it.icon} สร้าง ${it.name} สำเร็จ!`);
    persist(); updateAllUI();
  });
  document.querySelectorAll('[data-cd]').forEach(b => b.onclick = () => {
    const dr = getDriver(b.getAttribute('data-cd'));
    if (save.unlockedDrivers.includes(dr.id) || (save.lv < dr.reqLv && !save.devMode) || !canAfford(dr.cost)) return;
    spend(dr.cost);
    save.unlockedDrivers.push(dr.id);
    save.driverStars[dr.id] = 1;
    save.crafts += 1;
    equipDriver(dr.id, true);
  });
  document.querySelectorAll('[data-eq]').forEach(b => b.onclick = () => {
    const id = b.getAttribute('data-eq');
    if (!save.unlockedDrivers.includes(id)) return showToast('🔒 ยังไม่ได้ปลดล็อกเข็มขัดนี้');
    equipDriver(id, false);
  });
  document.querySelectorAll('[data-up]').forEach(b => b.onclick = () => {
    if (save.sp <= 0) return;
    const k = b.getAttribute('data-up');
    save.stats[k] += 1; save.sp -= 1;
    if (k === 'hp') player.hp += 26;
    sfx.pickup(); persist(); updateAllUI();
  });
  document.querySelectorAll('[data-ms]').forEach(b => b.onclick = () => {
    const m = MISSIONS.find(x => x.id === b.getAttribute('data-ms'));
    if (!m || !m.check(save) || save.claimedMissions.includes(m.id)) return;
    save.claimedMissions.push(m.id);
    save.crystals += m.reward;
    sfx.heal();
    showToast(`💠 รับรางวัลภารกิจ +${m.reward} คริสตัล!`);
    persist(); updateAllUI();
  });
}

function pullGacha(count, cost) {
  if (save.crystals < cost) return showToast(`💠 คริสตัลไม่พอ (ต้องใช้ ${cost}💠)`);
  save.crystals -= cost;
  const ssrPool = DRIVERS.filter(d => d.source === 'gacha' && d.rarity === 'SSR');
  const srPool = DRIVERS.filter(d => d.source === 'gacha' && d.rarity === 'SR');
  const res = [];
  let gotSSR = false;

  for (let i = 0; i < count; i++) {
    save.pity += 1;
    const r = Math.random() * 100;
    let pick = null;
    if (save.pity >= 30 || r < 5) {
      pick = ssrPool[Math.floor(Math.random() * ssrPool.length)];
      save.pity = 0;
      gotSSR = true;
    } else if (r < 25 || (count === 10 && i === 9 && res.every(x => x.rarity === 'R'))) {
      pick = srPool[Math.floor(Math.random() * srPool.length)];
    }

    if (pick) {
      const dup = save.unlockedDrivers.includes(pick.id);
      if (!dup) { save.unlockedDrivers.push(pick.id); save.driverStars[pick.id] = 1; }
      else save.driverStars[pick.id] = Math.min(5, (save.driverStars[pick.id] || 1) + 1);
      res.push({ rarity: pick.rarity, txt: `🎛️ ${pick.name} (${dup ? 'อัปดาว★' : 'ใหม่!'})` });
    } else {
      const k = ['scrap', 'bio', 'volt', 'gold'][Math.floor(Math.random() * 4)];
      if (k === 'gold') { save.gold += 55; res.push({ rarity: 'R', txt: '🪙 +55 ทอง' }); }
      else { save.mats[k] += 3; res.push({ rarity: 'R', txt: `${MAT_META[k].icon} ${MAT_META[k].name} x3` }); }
    }
  }
  sfx.gacha(gotSSR);
  const fxX = currentBuilding?.id === 'summon_hall' ? 15.4 : player.x;
  const fxZ = currentBuilding?.id === 'summon_hall' ? -2.2 : player.z;
  spawnRing(fxX, fxZ, gotSSR ? 0xfbbf24 : 0x38bdf8, gotSSR ? 6.8 : 3.8);
  if (gotSSR) shake = 0.24;
  addPopup3D(fxX, 2.5, fxZ, gotSSR ? '★ SSR SUMMON! ★' : '✨ SUMMON!', gotSSR ? '#fde047' : '#7dd3fc');
  el('gachaResultsBox').classList.remove('hidden');
  el('gachaResultsGrid').innerHTML = res.map(x => `<div class="res-chip ${x.rarity}">${x.txt}</div>`).join('');
  persist(); updateAllUI();
}

// ============================================================
// 7. INPUT & BUTTON BINDINGS
// ============================================================
function switchTab(tab, fromAutoWalk = false) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-tab') === tab));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('hidden', p.id !== `tab-${tab}`));
  updateAllUI();

  if (!fromAutoWalk && save.zone === 'tokyo') {
    const tabToBld = {
      gacha: 'summon_hall',
      craft: 'rider_lab',
      missions: 'rider_cafe',
      drivers: 'rider_hall',
      stats: 'rider_hall'
    };
    const targetBld = tabToBld[tab];
    if (targetBld && currentBuilding?.id !== targetBld) {
      startCityAutoWalk(targetBld);
    }
  }
}
document.querySelectorAll('.tab-btn').forEach(b => b.onclick = () => switchTab(b.getAttribute('data-tab')));
document.querySelectorAll('[data-goto]').forEach(b => b.onclick = () => startCityAutoWalk(b.getAttribute('data-goto')));

// Analog Joystick
const jz = el('joyZone'), jk = el('joyKnob');
function moveJoy(cx, cy) {
  const r = jz.getBoundingClientRect();
  const dx = cx - (r.left + r.width / 2);
  const dy = cy - (r.top + r.height / 2);
  const maxR = r.width * 0.35;
  const dist = Math.hypot(dx, dy);
  const cl = Math.min(dist, maxR);
  const a = Math.atan2(dy, dx);
  jk.style.transform = `translate(${Math.cos(a) * cl}px, ${Math.sin(a) * cl}px)`;
  joy.dx = dist > 5 ? (Math.cos(a) * cl) / maxR : 0;
  joy.dy = dist > 5 ? (Math.sin(a) * cl) / maxR : 0;
}
jz.addEventListener('pointerdown', e => { e.preventDefault(); joy.active = true; joy.id = e.pointerId; jz.setPointerCapture(e.pointerId); moveJoy(e.clientX, e.clientY); });
jz.addEventListener('pointermove', e => { if (joy.active && e.pointerId === joy.id) { e.preventDefault(); moveJoy(e.clientX, e.clientY); } });
const endJoy = e => { if (e.pointerId === joy.id) { joy.active = false; joy.dx = 0; joy.dy = 0; jk.style.transform = 'translate(0,0)'; } };
jz.addEventListener('pointerup', endJoy);
jz.addEventListener('pointercancel', endJoy);

el('ctlAttack').addEventListener('pointerdown', e => { e.preventDefault(); doAttack(); });
el('ctlSkill').addEventListener('pointerdown', e => { e.preventDefault(); doSkill(); });
el('ctlHeal').addEventListener('pointerdown', e => { e.preventDefault(); usePotion(); });
el('ctlHenshin').addEventListener('pointerdown', e => {
  e.preventDefault();
  const idx = save.unlockedDrivers.indexOf(save.currentDriver);
  const next = save.unlockedDrivers[(idx + 1) % save.unlockedDrivers.length];
  if (next) equipDriver(next, false);
});
el('btnInteract').onclick = () => { if (nearStation) triggerStation(nearStation); };

window.addEventListener('keydown', e => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = true;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = true;
  if (e.code === 'KeyJ' || e.code === 'Space') doAttack();
  if (e.code === 'KeyK') doSkill();
  if (e.code === 'KeyH') usePotion();
  if (e.code === 'KeyE' && nearStation) triggerStation(nearStation);
});
window.addEventListener('keyup', e => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = false;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = false;
});

// Top Header & Modals
const timeOrder = ['day', 'sunset', 'night'];
el('btnTime').onclick = () => {
  const next = timeOrder[(timeOrder.indexOf(save.timeOfDay) + 1) % timeOrder.length];
  applyTimeOfDay(next);
  showToast(`🕒 เปลี่ยนบรรยากาศเป็น: ${TIME_PRESETS[next].icon} ${TIME_PRESETS[next].label}`);
};
el('btnWarpTop').onclick = openStageModal;
el('btnCloseStage').onclick = () => el('stageModal').classList.add('hidden');
el('stageModal').onclick = e => { if (e.target === el('stageModal')) el('stageModal').classList.add('hidden'); };
el('btnRespawnTokyo').onclick = () => enterZone('tokyo');
el('btnSound').onclick = () => { save.sound = !save.sound; el('btnSound').textContent = save.sound ? '🔊' : '🔇'; persist(); };
el('btnAuto').onclick = () => {
  if (!isAutoUnlocked()) return showToast('🔒 ต้องถึง MAX LV 20 ก่อนจึงจะปลดล็อก AUTO (หรือใช้โหมด DEV)');
  autoPlay = !autoPlay;
  showToast(autoPlay ? '🤖 เปิดโหมดต่อสู้อัตโนมัติแล้ว' : '✋ ปิดโหมดออโต้ (กลับเป็นบังคับมือ)');
  updateHUD();
};
el('btnPull1').onclick = () => pullGacha(1, 2);
el('btnPull10').onclick = () => pullGacha(10, 18);
el('btnDaily').onclick = () => {
  const today = new Date().toISOString().slice(0, 10);
  if (save.lastDaily === today) return showToast('💠 วันนี้รับโบนัสไปแล้วครับ');
  save.lastDaily = today; save.crystals += 3;
  sfx.heal(); showToast('🎁 รับโบนัสรายวัน +3 คริสตัล!');
  persist(); updateAllUI();
};

// Developer Mode
el('btnDev').onclick = () => el('devDrawer').classList.toggle('hidden');
el('btnCloseDev').onclick = () => el('devDrawer').classList.add('hidden');
el('devUnlockAll').onclick = () => {
  save.devMode = true;
  save.lv = MAX_LV; save.exp = 0; save.sp = Math.max(save.sp, 30);
  save.gold += 50000; save.crystals += 500;
  save.mats = { scrap: 999, bio: 999, volt: 999, gem: 999 };
  save.items.potion = 99; save.items.energy = 99;
  save.unlockedDrivers = DRIVERS.map(d => d.id);
  DRIVERS.forEach(d => { save.driverStars[d.id] = 5; });
  player.hp = getDerived().maxHp; player.sp = 100;
  sfx.henshin();
  showToast('🚀 DEV MODE: ปลดล็อกไรเดอร์ครบ 8 ร่าง, MAX LV 20, AUTO และของทั้งหมดแล้ว!');
  persist(); updateAllUI();
};
el('devGod').onclick = () => {
  godMode = !godMode;
  el('devGod').textContent = `🛡 อมตะ: ${godMode ? 'เปิด' : 'ปิด'}`;
};
el('devFull').onclick = () => { player.hp = getDerived().maxHp; player.sp = 100; sfx.heal(); };
el('devBoss').onclick = async () => {
  if (getZone(save.zone).isSafe) await enterZone('shibuya');
  spawnEnemy(true);
};
el('devLv').onclick = () => {
  if (save.lv < MAX_LV) { save.lv += 1; save.sp += 3; save.crystals += 2; player.hp = getDerived().maxHp; sfx.levelUp(); }
  persist(); updateAllUI();
};
el('devMats').onclick = () => {
  save.mats.scrap += 50; save.mats.bio += 50; save.mats.volt += 50; save.mats.gem += 50;
  sfx.pickup(); showToast('📦 +50 วัตถุดิบทุกชนิด!'); persist(); updateAllUI();
};
el('devCry').onclick = () => {
  save.crystals += 30; sfx.pickup(); showToast('💠 +30 คริสตัลกาชา!'); persist(); updateAllUI();
};
el('devReset').onclick = () => {
  if (confirm('รีเซ็ตเซฟกลับเป็นผู้เล่นใหม่ LV 1 ทั้งหมด?')) {
    save = defaultSave(); godMode = false; autoPlay = false;
    el('devGod').textContent = '🛡 อมตะ: ปิด';
    persist(); rebuildRiderMesh(); enterZone('tokyo'); updateAllUI();
  }
};

// ============================================================
// 8. BOOTSTRAP
// ============================================================
el('btnSound').textContent = save.sound ? '🔊' : '🔇';
player.hp = getDerived().maxHp;
rebuildRiderMesh();
enterZone('tokyo');

let prevTs = performance.now();
function loop(ts) {
  const dt = Math.min(0.05, (ts - prevTs) / 1000);
  prevTs = ts;
  update(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
