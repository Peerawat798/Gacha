export const MAX_LV = 20;
export const WORLD_HALF = 54; // Massive 108x108 Open Farming Zones (9x larger!)
export const TOKYO_HALF = 44; // Ultra-Dense Tokyo Metropolis playable core -44..44 (with 130x130 skyline!)
export const TOWER_ARENA_HALF = 17; // 34x34 Sky-Deck Battle Arena per Tower Floor

export const TIME_PRESETS = {
  day: {
    id: 'day',
    label: 'กลางวัน',
    icon: '☀️',
    sky: 0x7ec8e3,
    fog: 0x9cd8f0,
    ambient: 0xffffff,
    ambientInt: 0.78,
    sunColor: 0xfff7dc,
    sunInt: 1.35,
    sunPos: [14, 24, 14],
    lampIntensity: 0
  },
  sunset: {
    id: 'sunset',
    label: 'เย็น',
    icon: '🌅',
    sky: 0xe87b4f,
    fog: 0xd96b43,
    ambient: 0xffc8a2,
    ambientInt: 0.62,
    sunColor: 0xff9b54,
    sunInt: 1.25,
    sunPos: [-22, 11, 10],
    lampIntensity: 1.2
  },
  night: {
    id: 'night',
    label: 'กลางคืน',
    icon: '🌙',
    sky: 0x0d152b,
    fog: 0x131d3a,
    ambient: 0x6b88d4,
    ambientInt: 0.48,
    sunColor: 0xa5c9ff,
    sunInt: 0.7,
    sunPos: [10, 22, -16],
    lampIntensity: 2.4
  }
};

export const DRIVERS = [
  {
    id: 'hopper',
    name: 'Crimson Hopper',
    thai: 'คริมสัน ฮอปเปอร์',
    belt: 'Hopper Driver',
    source: 'craft',
    rarity: 'R',
    reqLv: 1,
    cost: { gold: 0, scrap: 0, bio: 0, volt: 0, gem: 0 },
    atkM: 1.0, defM: 1.0, hpM: 1.0, spdM: 1.0,
    skill: 'Rider Kick',
    style: 'hopper',
    c: { armor: 0xd62828, dark: 0x7f1414, sub: 0x1f2937, eye: 0xffd166, scarf: 0xf77f00, belt: 0xe5e7eb, core: 0xef4444, fx: 0xff595e }
  },
  {
    id: 'cyclops',
    name: 'Azure Cyclops',
    thai: 'อาซูร์ ไซคลอปส์',
    belt: 'Cyclops Driver',
    source: 'craft',
    rarity: 'R',
    reqLv: 4,
    cost: { gold: 120, scrap: 8, bio: 4, volt: 0, gem: 0 },
    atkM: 1.32, defM: 1.2, hpM: 1.18, spdM: 1.18,
    skill: 'Cyclone Slash',
    style: 'cyclops',
    c: { armor: 0x0284c7, dark: 0x075985, sub: 0xe2e8f0, eye: 0x38bdf8, scarf: 0x06b6d4, belt: 0x94a3b8, core: 0x38bdf8, fx: 0x38bdf8 }
  },
  {
    id: 'dragoon',
    name: 'Solar Dragoon',
    thai: 'โซลาร์ ดรากูน',
    belt: 'Solar Driver',
    source: 'craft',
    rarity: 'SR',
    reqLv: 8,
    cost: { gold: 320, scrap: 14, bio: 8, volt: 6, gem: 1 },
    atkM: 1.72, defM: 1.48, hpM: 1.45, spdM: 1.08,
    skill: 'Solar Burst',
    style: 'dragoon',
    c: { armor: 0xea580c, dark: 0x9a3412, sub: 0xfef3c7, eye: 0xfacc15, scarf: 0xdc2626, belt: 0xf59e0b, core: 0xfef08a, fx: 0xfb923c }
  },
  {
    id: 'falcon',
    name: 'Thunder Falcon',
    thai: 'ธันเดอร์ ฟอลคอน',
    belt: 'Volt Driver',
    source: 'craft',
    rarity: 'SR',
    reqLv: 13,
    cost: { gold: 650, scrap: 22, bio: 12, volt: 14, gem: 3 },
    atkM: 2.15, defM: 1.65, hpM: 1.68, spdM: 1.3,
    skill: 'Volt Storm',
    style: 'falcon',
    c: { armor: 0xeab308, dark: 0xa16207, sub: 0x1e1b4b, eye: 0x67e8f9, scarf: 0xfde047, belt: 0x38bdf8, core: 0xfde047, fx: 0xfde047 }
  },
  {
    id: 'astral',
    name: 'Astral Sovereign',
    thai: 'แอสทรัล ซอฟเวอเรน',
    belt: 'Astral Driver',
    source: 'craft',
    rarity: 'SSR',
    reqLv: 18,
    cost: { gold: 1100, scrap: 32, bio: 18, volt: 22, gem: 6 },
    atkM: 2.8, defM: 2.1, hpM: 2.15, spdM: 1.25,
    skill: 'Astral Finish',
    style: 'astral',
    c: { armor: 0xf8fafc, dark: 0x64748b, sub: 0x0f172a, eye: 0x22d3ee, scarf: 0xf59e0b, belt: 0xfbbf24, core: 0x22d3ee, fx: 0x67e8f9 }
  },
  // Limited Event Gacha Drivers (F2P Friendly)
  {
    id: 'cyber',
    name: 'Cyber Zero',
    thai: 'ไซเบอร์ ซีโร่ (อีเว้น)',
    belt: 'Zero Chip Driver',
    source: 'gacha',
    rarity: 'SR',
    reqLv: 1,
    atkM: 1.85, defM: 1.52, hpM: 1.5, spdM: 1.35,
    skill: 'Zero Overdrive',
    style: 'cyber',
    c: { armor: 0x0ea5e9, dark: 0x0c4a6e, sub: 0x0f172a, eye: 0x2dd4bf, scarf: 0x2dd4bf, belt: 0xe2e8f0, core: 0x2dd4bf, fx: 0x2dd4bf }
  },
  {
    id: 'eclipse',
    name: 'Crimson Eclipse',
    thai: 'คริมสัน อีคลิปส์ (ลิมิเต็ด)',
    belt: 'Eclipse Driver',
    source: 'gacha',
    rarity: 'SSR',
    reqLv: 1,
    atkM: 2.6, defM: 1.9, hpM: 1.95, spdM: 1.28,
    skill: 'Eclipse Nova',
    style: 'eclipse',
    c: { armor: 0x991b1b, dark: 0x450a0a, sub: 0x18181b, eye: 0xf43f5e, scarf: 0xf59e0b, belt: 0xfbbf24, core: 0xf43f5e, fx: 0xf43f5e }
  },
  {
    id: 'overlord',
    name: 'Golden Overlord',
    thai: 'โกลเด้น โอเวอร์ลอร์ด (ลิมิเต็ด)',
    belt: 'Crown Driver',
    source: 'gacha',
    rarity: 'SSR',
    reqLv: 1,
    atkM: 3.0, defM: 2.2, hpM: 2.28, spdM: 1.26,
    skill: 'Royal Judgment',
    style: 'overlord',
    c: { armor: 0xfbbf24, dark: 0xb45309, sub: 0x111827, eye: 0xfef08a, scarf: 0xdc2626, belt: 0xfef08a, core: 0xef4444, fx: 0xfbbf24 }
  }
];

export const ZONES = [
  {
    id: 'tokyo',
    name: 'กลางกรุงโตเกียว',
    shortName: 'โตเกียว (เมือง)',
    icon: '🗼',
    reqLv: 1,
    isSafe: true,
    desc: 'ฐานทัพหลัก — ร้านคราฟต์, ตู้กาชาอีเว้น, จุดฮีล และประตูวาร์ปเลือกด่าน',
    drops: 'เขตปลอดภัย',
    groundColor: 0x475569,
    accentColor: 0x64748b,
    scale: 1
  },
  {
    id: 'shibuya',
    name: 'ชานเมืองชิบูย่า',
    shortName: 'ชิบูย่า',
    icon: '🌿',
    reqLv: 1,
    isSafe: false,
    desc: 'ตรอกซอกซอยและสวนกลางเมือง เหมาะสำหรับฟาร์มช่วงเริ่มต้น',
    drops: '🔩 เศษโลหะ • 🧬 แกนชีวภาพ',
    bossName: 'ALPHA BEETLE',
    groundColor: 0x4d7c3f,
    accentColor: 0x3f6234,
    scale: 1.0
  },
  {
    id: 'bay',
    name: 'ท่าเรือโตเกียวเบย์',
    shortName: 'โตเกียวเบย์',
    icon: '🏗️',
    reqLv: 5,
    isSafe: false,
    desc: 'โกดังตู้คอนเทนเนอร์ริมทะเล มอนเกราะหนักและบอส Iron Golem',
    drops: '🔩 โลหะ • 🧬 ชีวภาพ • 💠 บอส',
    bossName: 'IRON GOLEM',
    groundColor: 0x57534e,
    accentColor: 0x44403c,
    scale: 1.85
  },
  {
    id: 'bridge',
    name: 'สะพานสายฟ้า',
    shortName: 'สะพานสายฟ้า',
    icon: '⛈️',
    reqLv: 10,
    isSafe: false,
    desc: 'สะพานข้ามทะเลท่ามกลางพายุ โดรนยิงไกลและบอส Volt Tyrant',
    drops: '⚡ เซลล์สายฟ้า • 🔩 • 💠 บอส',
    bossName: 'VOLT TYRANT',
    groundColor: 0x334155,
    accentColor: 0x1e293b,
    scale: 3.0
  },
  {
    id: 'tower',
    name: 'ยอดโตเกียวทาวเวอร์',
    shortName: 'ยอดทาวเวอร์',
    icon: '🌌',
    reqLv: 15,
    isSafe: false,
    desc: 'ลานฟาร์มกว้างใหญ่เหนือกรุงโตเกียว กลุ่มมอนโหด วัตถุดิบหายาก และบอสใหญ่ Omega Shogun',
    drops: '💎 อัญมณีไรเดอร์ • ⚡ • 💠 บอส',
    bossName: 'OMEGA SHOGUN',
    groundColor: 0x312e81,
    accentColor: 0x1e1b4b,
    scale: 4.5
  },
  {
    id: 'tower_climb',
    name: 'หอคอยไรเดอร์ 12 ชั้น',
    shortName: 'หอคอย 12 ชั้น',
    icon: '🗼',
    reqLv: 1,
    isSafe: false,
    isTower: true,
    desc: 'ไต่หอคอยท้าทาย 12 ชั้น! เคลียร์แต่ละชั้นเปิดหีบสุ่มของดี (คริสตัล / อัญมณี / ชิปสเตตัสถาวร / อัปดาวเข็มขัด!)',
    drops: '🎁 หีบสุ่มของดีทุกชั้น • 💠 คริสตัล • 🗡️ ชิปถาวร',
    bossName: 'OMEGA SHOGUN EX',
    groundColor: 0x1e1b4b,
    accentColor: 0x38bdf8,
    scale: 1.0
  }
];

export const TOWER_FLOORS = [
  { floor: 1,  title: 'ชั้น 1: ลานทดสอบไรเดอร์',        count: 5, scale: 0.95, boss: null,              accent: '#38bdf8', sky: 'day' },
  { floor: 2,  title: 'ชั้น 2: ด่านลาดตระเวนไคจิน',      count: 6, scale: 1.15, boss: null,              accent: '#22d3ee', sky: 'day' },
  { floor: 3,  title: 'ชั้น 3: ฝูงด้วงเกราะเหล็ก',       count: 6, scale: 1.38, boss: null,              accent: '#34d399', sky: 'day' },
  { floor: 4,  title: 'ชั้น 4: บอสผู้พิทักษ์ Mantis',   count: 4, scale: 1.65, boss: 'CRIMSON MANTIS',  accent: '#f59e0b', sky: 'sunset', isBossFloor: true },
  { floor: 5,  title: 'ชั้น 5: ระเบียงฟ้าโดรนสายฟ้า',    count: 7, scale: 1.95, boss: null,              accent: '#60a5fa', sky: 'sunset' },
  { floor: 6,  title: 'ชั้น 6: กองพันไซเบอร์ไคจิน',      count: 7, scale: 2.25, boss: null,              accent: '#818cf8', sky: 'sunset' },
  { floor: 7,  title: 'ชั้น 7: ป้อมปราการเหล็กกล้า',     count: 8, scale: 2.6,  boss: null,              accent: '#a78bfa', sky: 'sunset' },
  { floor: 8,  title: 'ชั้น 8: บอสยักษ์ Thunder Titan',  count: 5, scale: 3.0,  boss: 'THUNDER TITAN',   accent: '#f97316', sky: 'night',  isBossFloor: true },
  { floor: 9,  title: 'ชั้น 9: เขตพายุพลังงานสูง',       count: 8, scale: 3.45, boss: null,              accent: '#ec4899', sky: 'night' },
  { floor: 10, title: 'ชั้น 10: กองทัพเงามืดโตเกียว',    count: 9, scale: 3.9,  boss: null,              accent: '#f43f5e', sky: 'night' },
  { floor: 11, title: 'ชั้น 11: ประตูสู่ยอดบัลลังก์',    count: 9, scale: 4.4,  boss: null,              accent: '#e11d48', sky: 'night' },
  { floor: 12, title: 'ชั้น 12: ยอดหอคอย Omega Shogun',  count: 5, scale: 5.0,  boss: 'OMEGA SHOGUN EX', accent: '#facc15', sky: 'night',  isBossFloor: true }
];

export const CRAFT_ITEMS = [
  { id: 'potion', name: 'ยาฟื้นพลัง', icon: '💊', desc: 'ฟื้น HP 55%', cost: { gold: 25, scrap: 1, bio: 1 } },
  { id: 'energy', name: 'บูสต์ SP', icon: '🥤', desc: 'เติมเกจ SP 100%', cost: { gold: 35, bio: 1, volt: 1 } },
  { id: 'atkChip', name: 'ชิป ATK +6', icon: '🗡️', desc: 'พลังโจมตีถาวร +6', cost: { gold: 75, scrap: 4, volt: 2 } },
  { id: 'defPlate', name: 'เกราะ DEF +3', icon: '🛡️', desc: 'ป้องกัน +3 HP +18', cost: { gold: 75, scrap: 4, bio: 2 } }
];

export const MISSIONS = [
  { id: 'k10', label: 'ปราบไคจินครบ 10 ตัว', check: s => s.kills >= 10, prog: s => `${Math.min(10, s.kills)}/10`, reward: 4 },
  { id: 'b1', label: 'ปราบบอสครั้งแรก', check: s => s.bossKills >= 1, prog: s => `${Math.min(1, s.bossKills)}/1`, reward: 6 },
  { id: 'c3', label: 'คราฟต์ไอเทมครบ 3 ครั้ง', check: s => s.crafts >= 3, prog: s => `${Math.min(3, s.crafts)}/3`, reward: 4 },
  { id: 't4', label: 'พิชิตหอคอยไรเดอร์ถึงชั้น 4', check: s => (s.towerBestFloor || 0) >= 4, prog: s => `${Math.min(4, s.towerBestFloor || 0)}/4`, reward: 5 },
  { id: 't12', label: 'พิชิตยอดหอคอยไรเดอร์ชั้น 12!', check: s => (s.towerBestFloor || 0) >= 12, prog: s => `${Math.min(12, s.towerBestFloor || 0)}/12`, reward: 15 },
  { id: 'lv5', label: 'อัปถึง LV 5', check: s => s.lv >= 5, prog: s => `${Math.min(5, s.lv)}/5`, reward: 5 },
  { id: 'lv10', label: 'อัปถึง LV 10', check: s => s.lv >= 10, prog: s => `${Math.min(10, s.lv)}/10`, reward: 8 },
  { id: 'lv20', label: 'ถึง MAX LV 20 (ปลด AUTO!)', check: s => s.lv >= 20, prog: s => `${Math.min(20, s.lv)}/20`, reward: 15 }
];

export const MAT_META = {
  scrap: { icon: '🔩', name: 'เศษโลหะ', color: 0x94a3b8 },
  bio: { icon: '🧬', name: 'แกนชีวภาพ', color: 0x22c55e },
  volt: { icon: '⚡', name: 'เซลล์สายฟ้า', color: 0xfacc15 },
  gem: { icon: '💎', name: 'อัญมณีไรเดอร์', color: 0x38bdf8 }
};
