// Shared Server + Browser Catalog for "Laskar Birrul Walidain"
// 4 Core Family Roles + 8 Curated Cosmetic Appearances (100% Official CC0 KayKit GLBs)
// Cosmetic appearances NEVER change combat stats!

export const ROLE_ALIASES = {
  ayah: "ayah",
  barbarian: "ayah",
  ibu: "ibu",
  tabib: "ibu",
  anak: "anak",
  kakak: "kakak",
  pemanah: "kakak",
  pendekar: "kakak",
};

export function normalizeRole(role) {
  const key = String(role || "ayah").toLowerCase().trim();
  return ROLE_ALIASES[key] || "ayah";
}

export const CORE_ROLES = ["ayah", "ibu", "anak", "kakak"];

export const HERO_ROSTER = {
  ayah: {
    id: "ayah",
    label: "Ayah",
    badge: "Ksatria",
    color: "#f59e0b",
    modelUrl: "/assets/kaykit/characters/Knight.glb",
    desc: "Kuat mendorong & menarik balok raksasa, perisai pelindung keluarga di garis depan",
    baseHp: 140,
    speedMult: 1.0,
    canPushBlock: true,
    canShadow: false,
    canHealSkill: false,
    canReadAncient: false,
    scaleXZ: 0.74,
    scaleY: 0.98,
    headScale: 0.73,
    helmNode: "Knight_Helmet",
    capeNode: "Knight_Cape",
    allEquipNodes: [
      "1H_Sword",
      "1H_Sword_Offhand",
      "2H_Sword",
      "Badge_Shield",
      "Rectangle_Shield",
      "Round_Shield",
      "Spike_Shield",
      "1H_Axe",
      "1H_Axe_Offhand",
      "2H_Axe",
      "Barbarian_Round_Shield",
      "Mug",
    ],
    defaultAppearance: "ayah_ksatria",
    defaultWeapon: "pedang_perisai",
    defaultArmor: "zirah_kuil",
    weapons: [
      {
        id: "pedang_perisai",
        name: "Pedang & Perisai Lambang",
        icon: "⚔️",
        rarity: "biasa",
        desc: "Seimbang · +12% Pertahanan",
        source: "Perlengkapan Awal",
        showNodes: ["1H_Sword", "Badge_Shield", "1H_Axe", "Barbarian_Round_Shield"],
        attacks: ["1H_Melee_Attack_Slice_Horizontal", "1H_Melee_Attack_Slice_Diagonal", "1H_Melee_Attack_Chop"],
        damage: [16, 18, 24],
        knockback: [2.6, 3.0, 5.0],
        range: 2.35,
        arcCos: 0.15,
        defBonus: 0.12,
      },
      {
        id: "pedang_kembar",
        name: "Senjata Kembar Ksatria",
        icon: "🗡️",
        rarity: "langka",
        desc: "Kombo ganda · +18% Serangan",
        source: "Peti Aula & Teka-Teki",
        showNodes: ["1H_Sword", "1H_Sword_Offhand", "1H_Axe", "1H_Axe_Offhand"],
        attacks: ["Dualwield_Melee_Attack_Slice", "Dualwield_Melee_Attack_Chop", "Dualwield_Melee_Attack_Stab"],
        damage: [17, 20, 26],
        knockback: [2.4, 2.8, 4.8],
        range: 2.3,
        arcCos: 0.1,
        defBonus: 0.04,
      },
      {
        id: "pedang_agung",
        name: "Senjata Agung 2-Tangan",
        icon: "🪓",
        rarity: "legendaris",
        desc: "Tebasan luas · +25% Serangan",
        source: "Hadiah Bos & Misi Rahasia",
        showNodes: ["2H_Sword", "2H_Axe"],
        attacks: ["2H_Melee_Attack_Slice", "2H_Melee_Attack_Chop", "2H_Melee_Attack_Spin"],
        damage: [19, 22, 28],
        knockback: [3.2, 3.6, 5.8],
        range: 2.75,
        arcCos: -0.05,
        defBonus: 0.0,
      },
    ],
  },

  ibu: {
    id: "ibu",
    label: "Ibu",
    badge: "Tabib",
    color: "#34d399",
    modelUrl: "/assets/kaykit/characters/Mage.glb",
    desc: "Tabib penyembuh keluarga [H] & ahli membaca prasasti tulisan kuno",
    baseHp: 120,
    speedMult: 1.02,
    canPushBlock: false,
    canShadow: false,
    canHealSkill: true,
    canReadAncient: true,
    scaleXZ: 0.7,
    scaleY: 0.93,
    headScale: 0.74,
    helmNode: "Mage_Hat",
    capeNode: "Mage_Cape",
    allEquipNodes: ["2H_Staff", "1H_Wand", "Spellbook", "Spellbook_open"],
    defaultAppearance: "ibu_tabib",
    defaultWeapon: "tongkat_kitab",
    defaultArmor: "jubah_zamrud",
    weapons: [
      {
        id: "tongkat_kitab",
        name: "Tongkat Suci & Kitab Doa",
        icon: "📖",
        rarity: "biasa",
        desc: "+30% Kekuatan Sembuh",
        source: "Perlengkapan Awal",
        showNodes: ["1H_Wand", "Spellbook_open"],
        attacks: ["Spellcast_Shoot", "Spellcast_Raise", "Spellcast_Shoot"],
        damage: [13, 15, 20],
        knockback: [2.0, 2.2, 3.6],
        range: 2.5,
        arcCos: 0.2,
        projectile: "heal_bolt",
        healPowerMult: 1.3,
      },
      {
        id: "kitab_segel",
        name: "Tongkat & Kitab Segel",
        icon: "📜",
        rarity: "langka",
        desc: "Cooldown Sembuh lebih cepat",
        source: "Peti Aula & Teka-Teki",
        showNodes: ["1H_Wand", "Spellbook"],
        attacks: ["Spellcast_Shoot", "Spellcast_Shoot", "Spellcast_Raise"],
        damage: [16, 19, 24],
        knockback: [2.0, 2.4, 4.0],
        range: 2.5,
        arcCos: 0.2,
        projectile: "heal_bolt",
        healPowerMult: 1.15,
        healCooldown: 5.0,
      },
      {
        id: "staf_surya",
        name: "Staf Surya Agung",
        icon: "☀️",
        rarity: "legendaris",
        desc: "Sinar jarak jauh · +20% Serangan",
        source: "Hadiah Bos & Misi Rahasia",
        showNodes: ["2H_Staff"],
        attacks: ["Spellcast_Shoot", "1H_Melee_Attack_Slice_Horizontal", "Spellcast_Raise"],
        damage: [18, 21, 27],
        knockback: [2.4, 2.6, 4.4],
        range: 2.7,
        arcCos: 0.18,
        projectile: "heal_bolt",
        healPowerMult: 1.25,
      },
    ],
  },

  anak: {
    id: "anak",
    label: "Anak",
    badge: "Bayang",
    color: "#38bdf8",
    modelUrl: "/assets/kaykit/characters/Rogue.glb",
    desc: "Masuk & melihat Dunia Bayang [Q], jembatan tak kasatmata & angka rahasia",
    baseHp: 112,
    speedMult: 1.05,
    canPushBlock: false,
    canShadow: true,
    canHealSkill: false,
    canReadAncient: false,
    scaleXZ: 0.64,
    scaleY: 0.8,
    headScale: 0.76,
    helmNode: null,
    capeNode: "Rogue_Cape",
    allEquipNodes: [
      "2H_Staff",
      "1H_Wand",
      "Spellbook",
      "Spellbook_open",
      "2H_Crossbow",
      "1H_Crossbow",
      "Knife",
      "Knife_Offhand",
      "Throwable",
    ],
    defaultAppearance: "anak_pengelana",
    defaultWeapon: "staf_kristal",
    defaultArmor: "zirah_kuil",
    weapons: [
      {
        id: "staf_kristal",
        name: "Staf Kristal Cahaya",
        icon: "🪄",
        rarity: "biasa",
        desc: "Bola cahaya jarak jauh",
        source: "Perlengkapan Awal",
        showNodes: ["2H_Staff", "1H_Crossbow", "Throwable"],
        attacks: ["Spellcast_Shoot", "1H_Melee_Attack_Slice_Horizontal", "Spellcast_Raise"],
        damage: [15, 17, 22],
        knockback: [2.2, 2.5, 4.2],
        range: 2.55,
        arcCos: 0.18,
        projectile: "light_bolt",
      },
      {
        id: "wand_grimoire",
        name: "Tongkat & Kitab Bintang",
        icon: "✨",
        rarity: "langka",
        desc: "Sihir kilat · +20% Serangan",
        source: "Peti Aula & Teka-Teki",
        showNodes: ["1H_Wand", "Spellbook_open", "Knife", "Knife_Offhand"],
        attacks: ["Spellcast_Shoot", "Spellcast_Shoot", "Spellcast_Long"],
        damage: [18, 21, 27],
        knockback: [2.4, 2.8, 4.8],
        range: 2.65,
        arcCos: 0.2,
        projectile: "light_bolt",
      },
      {
        id: "staf_gerhana",
        name: "Staf Gerhana Kembar",
        icon: "🌙",
        rarity: "legendaris",
        desc: "Cahaya & Bayang · +28% Serangan",
        source: "Hadiah Bos & Misi Rahasia",
        showNodes: ["2H_Staff", "Spellbook_open"],
        attacks: ["Spellcast_Shoot", "Spellcast_Raise", "Spellcast_Long"],
        damage: [20, 23, 30],
        knockback: [2.6, 3.0, 5.0],
        range: 2.8,
        arcCos: 0.22,
        projectile: "light_bolt",
      },
    ],
  },

  kakak: {
    id: "kakak",
    label: "Kakak/Adik",
    badge: "Pemanah",
    color: "#a78bfa",
    modelUrl: "/assets/kaykit/characters/Rogue_Hooded.glb",
    desc: "Pemanah lincah · bidikan busur silang akurat & bantu drum/tuas cepat",
    baseHp: 116,
    speedMult: 1.08,
    canPushBlock: false,
    canShadow: false,
    canHealSkill: false,
    canReadAncient: false,
    scaleXZ: 0.71,
    scaleY: 0.95,
    headScale: 0.73,
    helmNode: null,
    capeNode: "Rogue_Cape",
    allEquipNodes: ["2H_Crossbow", "1H_Crossbow", "Knife", "Knife_Offhand", "Throwable"],
    defaultAppearance: "kakak_pemanah",
    defaultWeapon: "busur_berat",
    defaultArmor: "zirah_kuil",
    weapons: [
      {
        id: "busur_berat",
        name: "Busur Silang Penjaga",
        icon: "🏹",
        rarity: "biasa",
        desc: "Panah jarak jauh tajam",
        source: "Perlengkapan Awal",
        showNodes: ["2H_Crossbow"],
        attacks: ["2H_Ranged_Shoot", "1H_Melee_Attack_Slice_Horizontal", "2H_Ranged_Shoot"],
        damage: [15, 18, 23],
        knockback: [2.1, 2.4, 4.0],
        range: 2.4,
        arcCos: 0.2,
        projectile: "arrow_dart",
      },
      {
        id: "busur_belati",
        name: "Busur Tangan & Belati",
        icon: "🎯",
        rarity: "langka",
        desc: "Tembak sambil bergerak lincah",
        source: "Peti Aula & Teka-Teki",
        showNodes: ["1H_Crossbow", "Knife_Offhand"],
        attacks: ["1H_Ranged_Shoot", "Dualwield_Melee_Attack_Slice", "1H_Ranged_Shoot"],
        damage: [18, 21, 27],
        knockback: [2.0, 2.4, 4.0],
        range: 2.4,
        arcCos: 0.18,
        projectile: "arrow_dart",
      },
      {
        id: "belati_kembar",
        name: "Belati Kembar Pengintai",
        icon: "⚔️",
        rarity: "legendaris",
        desc: "Kombo jarak dekat kilat",
        source: "Hadiah Bos & Misi Rahasia",
        showNodes: ["Knife", "Knife_Offhand"],
        attacks: ["Dualwield_Melee_Attack_Slice", "Dualwield_Melee_Attack_Chop", "Dualwield_Melee_Attack_Stab"],
        damage: [20, 23, 30],
        knockback: [2.3, 2.8, 4.6],
        range: 2.35,
        arcCos: 0.12,
      },
    ],
  },
};

// 8 Curated Cosmetic Appearances (2 per role — ZERO stat changes, 100% KayKit CC0 GLBs!)
export const APPEARANCES = {
  ayah_ksatria: {
    id: "ayah_ksatria",
    role: "ayah",
    name: "Ksatria Kuil Emas",
    modelUrl: "/assets/kaykit/characters/Knight.glb",
    helmNode: "Knight_Helmet",
    capeNode: "Knight_Cape",
    showHelm: true,
    showCape: true,
    tintHex: 0xffe4a3,
    swatch: "#f59e0b",
  },
  ayah_panglima: {
    id: "ayah_panglima",
    role: "ayah",
    name: "Panglima Kapak Surya",
    modelUrl: "/assets/kaykit/characters/Barbarian.glb",
    helmNode: "Barbarian_Hat",
    capeNode: "Barbarian_Cape",
    showHelm: true,
    showCape: true,
    tintHex: 0xfdba74,
    swatch: "#ea580c",
  },
  ibu_tabib: {
    id: "ibu_tabib",
    role: "ibu",
    name: "Tabib Mahkota Zamrud",
    modelUrl: "/assets/kaykit/characters/Mage.glb",
    helmNode: "Mage_Hat",
    capeNode: "Mage_Cape",
    showHelm: false,
    healerCrown: true,
    showCape: true,
    tintHex: 0x6ee7b7,
    swatch: "#10b981",
  },
  ibu_cendekia: {
    id: "ibu_cendekia",
    role: "ibu",
    name: "Cendekia Cahaya Senja",
    modelUrl: "/assets/kaykit/characters/Mage.glb",
    helmNode: "Mage_Hat",
    capeNode: "Mage_Cape",
    showHelm: false,
    healerCrown: true,
    showCape: true,
    tintHex: 0xfde047,
    swatch: "#eab308",
  },
  anak_pengelana: {
    id: "anak_pengelana",
    role: "anak",
    name: "Petualang Bayang Cilik",
    modelUrl: "/assets/kaykit/characters/Rogue.glb",
    helmNode: null,
    capeNode: "Rogue_Cape",
    showHelm: false,
    showCape: true,
    tintHex: 0x38bdf8,
    swatch: "#06b6d4",
  },
  anak_penyihir: {
    id: "anak_penyihir",
    role: "anak",
    name: "Penyihir Bintang Biru",
    modelUrl: "/assets/kaykit/characters/Mage.glb",
    helmNode: "Mage_Hat",
    capeNode: "Mage_Cape",
    showHelm: true,
    showCape: true,
    tintHex: 0x7dd3fc,
    swatch: "#38bdf8",
  },
  kakak_pemanah: {
    id: "kakak_pemanah",
    role: "kakak",
    name: "Pemanah Rimba Berkerudung",
    modelUrl: "/assets/kaykit/characters/Rogue_Hooded.glb",
    helmNode: null,
    capeNode: "Rogue_Cape",
    showHelm: true,
    showCape: true,
    tintHex: 0xa7f3d0,
    swatch: "#22c55e",
  },
  kakak_pengintai: {
    id: "kakak_pengintai",
    role: "kakak",
    name: "Pengintai Fajar",
    modelUrl: "/assets/kaykit/characters/Rogue.glb",
    helmNode: null,
    capeNode: "Rogue_Cape",
    showHelm: false,
    showCape: true,
    tintHex: 0xd8b4fe,
    swatch: "#a855f7",
  },
};

export const RARITY_META = {
  biasa: { id: "biasa", label: "Biasa", color: "#cbd5e1", bg: "rgba(148,163,184,0.18)" },
  langka: { id: "langka", label: "Langka", color: "#38bdf8", bg: "rgba(56,189,248,0.20)" },
  legendaris: { id: "legendaris", label: "Legendaris", color: "#fbbf24", bg: "rgba(251,191,36,0.22)" },
};

export const ARMOR_SETS = {
  zirah_kuil: {
    id: "zirah_kuil",
    name: "Zirah Penjelajah Kuil",
    icon: "🛡️",
    rarity: "biasa",
    source: "Perlengkapan Awal",
    desc: "Setelan standar seimbang",
    hpBonus: 0,
    defBonus: 0.05,
    speedMult: 1.0,
    dmgMult: 1.0,
    emissiveHex: 0x000000,
    emissiveIntensity: 0,
    metalness: 0.15,
    roughness: 0.72,
  },
  jubah_zamrud: {
    id: "jubah_zamrud",
    name: "Jubah Zamrud Tabib",
    icon: "🧥",
    rarity: "langka",
    source: "Peti Aula & Teka-Teki",
    desc: "+22 Max HP & +30% Efek Sembuh",
    hpBonus: 22,
    defBonus: 0.1,
    speedMult: 1.03,
    dmgMult: 1.0,
    healMult: 1.3,
    emissiveHex: 0x059669,
    emissiveIntensity: 0.16,
    metalness: 0.18,
    roughness: 0.55,
  },
  zirah_bayang: {
    id: "zirah_bayang",
    name: "Zirah Bayang Ringan",
    icon: "🌙",
    rarity: "langka",
    source: "Peti Dunia Bayang",
    desc: "+14% Kecepatan & +15% Serangan",
    hpBonus: 5,
    defBonus: 0.04,
    speedMult: 1.14,
    dmgMult: 1.15,
    emissiveHex: 0x0284c7,
    emissiveIntensity: 0.18,
    metalness: 0.3,
    roughness: 0.48,
  },
  zirah_emas: {
    id: "zirah_emas",
    name: "Zirah Emas Surya",
    icon: "👑",
    rarity: "legendaris",
    source: "Hadiah Bos & Pencapaian",
    desc: "+35 Max HP & Tahan Pukul +18%",
    hpBonus: 35,
    defBonus: 0.18,
    speedMult: 0.96,
    dmgMult: 1.05,
    emissiveHex: 0xd97706,
    emissiveIntensity: 0.16,
    metalness: 0.45,
    roughness: 0.38,
  },
};

// === EXPERIENCE & LEVEL 1-30 (Dibagi Rata Seluruh Keluarga) ===
export const MAX_LEVEL = 30;
export const MAX_UPGRADE_LEVEL = 5;

export function xpRequiredForLevel(level) {
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level || 1)));
  if (lv <= 1) return 0;
  // Cumulative smooth curve: Lv2=100, Lv3=220, ..., Lv30=10250
  let total = 0;
  for (let i = 1; i < lv; i++) {
    total += 80 + i * 20;
  }
  return total;
}

export function getLevelInfoFromXp(totalXp = 0) {
  const xp = Math.max(0, Math.floor(Number(totalXp) || 0));
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpRequiredForLevel(level + 1)) {
    level++;
  }
  const curFloor = xpRequiredForLevel(level);
  const nextFloor = level < MAX_LEVEL ? xpRequiredForLevel(level + 1) : curFloor;
  const intoLevel = xp - curFloor;
  const span = Math.max(1, nextFloor - curFloor);
  return {
    level,
    xp,
    maxLevel: MAX_LEVEL,
    intoLevel,
    neededForNext: level < MAX_LEVEL ? span : 0,
    progressPct: level >= MAX_LEVEL ? 100 : Math.min(100, Math.round((intoLevel / span) * 100)),
  };
}

export function getUpgradeCost(currentUpgradeLevel = 0) {
  const lv = Math.max(0, Math.min(MAX_UPGRADE_LEVEL, Math.floor(currentUpgradeLevel || 0)));
  if (lv >= MAX_UPGRADE_LEVEL) return 0;
  return 20 + lv * 15; // 20, 35, 50, 65, 80 Serpihan Cahaya
}

export function getWeaponUpgradeMult(upgradeLevel = 0) {
  return 1 + Math.max(0, Math.min(MAX_UPGRADE_LEVEL, upgradeLevel || 0)) * 0.08;
}

export function getArmorUpgradeHpBonus(upgradeLevel = 0) {
  return Math.max(0, Math.min(MAX_UPGRADE_LEVEL, upgradeLevel || 0)) * 10;
}

// === POHON JURUS (6 Jurus per Peran = 2 Jalur Bertingkat T1 -> T2 -> T3) ===
export const SKILL_TREES = {
  ayah: [
    { id: "ayah_kokoh", tier: 1, branch: "Bertahan", icon: "shield", name: "Langkah Kokoh", desc: "Max HP +15, stabilitas tangkis naik", hpBonus: 15, defBonus: 0.04 },
    { id: "ayah_benteng", tier: 2, branch: "Bertahan", icon: "fortress", name: "Benteng Keluarga", desc: "Max HP +25, poise +8%", req: "ayah_kokoh", hpBonus: 25, defBonus: 0.08 },
    { id: "ayah_surya", tier: 3, branch: "Bertahan", icon: "sun", name: "Perisai Cahaya Agung", desc: "Max HP +30, energi tim +10%", req: "ayah_benteng", hpBonus: 30, energyGainMult: 0.10 },
    { id: "ayah_dorong", tier: 1, branch: "Menyerang", icon: "sword", name: "Bahu Pelindung", desc: "Kombo senjata +10% DMG", dmgMult: 0.10 },
    { id: "ayah_tebas", tier: 2, branch: "Menyerang", icon: "bolt", name: "Tebasan Fajar", desc: "Serangan +12% DMG & knockback", req: "ayah_dorong", dmgMult: 0.12 },
    { id: "ayah_serbu", tier: 3, branch: "Menyerang", icon: "flame", name: "Semangat Kepala Keluarga", desc: "Kecepatan gerak & ATK +10%", req: "ayah_tebas", speedMult: 0.10, dmgMult: 0.10 },
  ],
  ibu: [
    { id: "ibu_doa", tier: 1, branch: "Pemulihan", icon: "heart", name: "Doa Penenang", desc: "Kekuatan Sembuh [H] +20%", healMult: 0.20 },
    { id: "ibu_cepat", tier: 2, branch: "Pemulihan", icon: "clock", name: "Tangan Cekatan", desc: "Cooldown Sembuh [H] -1,5 detik", req: "ibu_doa", healCdReduce: 1.5 },
    { id: "ibu_sinar", tier: 3, branch: "Pemulihan", icon: "spark", name: "Cahaya Zamrud", desc: "Sembuh +25%, gerak +10%", req: "ibu_cepat", healMult: 0.25, speedMult: 0.10 },
    { id: "ibu_hikmah", tier: 1, branch: "Dukungan", icon: "book", name: "Hikmah Prasasti", desc: "Max HP +12, ATK sinar +10%", hpBonus: 12, dmgMult: 0.10 },
    { id: "ibu_lindungi", tier: 2, branch: "Dukungan", icon: "shield", name: "Kasih Pelindung", desc: "Max HP +20, DEF +8%", req: "ibu_hikmah", hpBonus: 20, defBonus: 0.08 },
    { id: "ibu_rahmat", tier: 3, branch: "Dukungan", icon: "sun", name: "Berkah Keluarga", desc: "ATK +15%, energi tim +20%", req: "ibu_lindungi", dmgMult: 0.15, energyGainMult: 0.20 },
  ],
  anak: [
    { id: "anak_lincah", tier: 1, branch: "Bayang", icon: "wind", name: "Langkah Cilik Gesit", desc: "Kecepatan gerak +8%", speedMult: 0.08 },
    { id: "anak_bayang", tier: 2, branch: "Bayang", icon: "moon", name: "Penjelajah Bayang", desc: "Max HP +15, DEF +8%", req: "anak_lincah", hpBonus: 15, defBonus: 0.08 },
    { id: "anak_gerhana", tier: 3, branch: "Bayang", icon: "spark", name: "Cahaya Dua Dunia", desc: "Max HP +20, gerak +10%", req: "anak_bayang", hpBonus: 20, speedMult: 0.10 },
    { id: "anak_bintang", tier: 1, branch: "Sihir", icon: "bolt", name: "Percikan Bintang", desc: "Bola cahaya +12% DMG", dmgMult: 0.12 },
    { id: "anak_kristal", tier: 2, branch: "Sihir", icon: "gem", name: "Fokus Kristal", desc: "ATK sihir +14%, energi +12%", req: "anak_bintang", dmgMult: 0.14, energyGainMult: 0.12 },
    { id: "anak_harapan", tier: 3, branch: "Sihir", icon: "sun", name: "Bintang Harapan", desc: "ATK sihir +18%, energi tim +15%", req: "anak_kristal", dmgMult: 0.18, energyGainMult: 0.15 },
  ],
  kakak: [
    { id: "kakak_bidik", tier: 1, branch: "Bidikan", icon: "target", name: "Bidikan Jitu", desc: "Panah & belati +12% DMG", dmgMult: 0.12 },
    { id: "kakak_kilat", tier: 2, branch: "Bidikan", icon: "bolt", name: "Tembakan Beruntun", desc: "Kombo jarak jauh +14% DMG", req: "kakak_bidik", dmgMult: 0.14 },
    { id: "kakak_elang", tier: 3, branch: "Bidikan", icon: "sun", name: "Mata Elang", desc: "ATK +16%, energi tim +12%", req: "kakak_kilat", dmgMult: 0.16, energyGainMult: 0.12 },
    { id: "kakak_angin", tier: 1, branch: "Lincah", icon: "wind", name: "Langkah Angin", desc: "Kecepatan gerak +9%", speedMult: 0.09 },
    { id: "kakak_siaga", tier: 2, branch: "Lincah", icon: "shield", name: "Pengawal Saudara", desc: "Max HP +20, DEF +8%", req: "kakak_angin", hpBonus: 20, defBonus: 0.08 },
    { id: "kakak_pelopor", tier: 3, branch: "Lincah", icon: "flame", name: "Pelopor Keluarga", desc: "Max HP +25, gerak +10%", req: "kakak_siaga", hpBonus: 25, speedMult: 0.10 },
  ],
};

export function getSkillTreeForRole(role) {
  return SKILL_TREES[normalizeRole(role)] || SKILL_TREES.ayah;
}

export function computeSkillBonuses(role, unlockedSkillIds = []) {
  const tree = getSkillTreeForRole(role);
  const set = new Set(Array.isArray(unlockedSkillIds) ? unlockedSkillIds : []);
  const out = {
    hpBonus: 0,
    dmgMult: 1.0,
    defBonus: 0,
    speedMult: 1.0,
    healMult: 1.0,
    healCdReduce: 0,
    energyGainMult: 1.0,
  };
  for (const sk of tree) {
    if (!set.has(sk.id)) continue;
    if (sk.hpBonus) out.hpBonus += sk.hpBonus;
    if (sk.dmgMult) out.dmgMult += sk.dmgMult;
    if (sk.defBonus) out.defBonus += sk.defBonus;
    if (sk.speedMult) out.speedMult += sk.speedMult;
    if (sk.healMult) out.healMult += sk.healMult;
    if (sk.healCdReduce) out.healCdReduce += sk.healCdReduce;
    if (sk.energyGainMult) out.energyGainMult += sk.energyGainMult;
  }
  return out;
}

// === KOSMETIK NON-STAT (Dari Peti, Bos, Misi Rahasia, Pencapaian — 0% Ubah Kekuatan) ===
export const COSMETIC_CLOAKS = [
  { id: "aura_default", icon: "✨", name: "Aura Cahaya Standar", rarity: "biasa", source: "Tersedia Sejak Awal", colorHex: 0xfde68a, unlockedByDefault: true },
  { id: "aura_zamrud", icon: "🌿", name: "Jubah Aura Zamrud", rarity: "langka", source: "Selesaikan Teka-Teki Kuil", colorHex: 0x34d399, achievementId: "ach_puzzle" },
  { id: "aura_bintang", icon: "🌌", name: "Aura Bintang Bayang", rarity: "langka", source: "Temukan Relik Rahasia / Peti", colorHex: 0x38bdf8, achievementId: "ach_relic" },
  { id: "aura_surya", icon: "👑", name: "Mahkota Cahaya Raja", rarity: "legendaris", source: "Kalahkan Panglima Kabut Kuno", colorHex: 0xfbbf24, achievementId: "ach_boss" },
  { id: "aura_kasih", icon: "💛", name: "Lencana Birrul Walidain", rarity: "legendaris", source: "Tolong Teman / Main Keluarga", colorHex: 0xf472b6, achievementId: "ach_revive" },
];

// === AKSESORI 3D LANGSUNG DI LAYAR PILIH KARAKTER (Kosmetik Murni, Ramah Anak) ===
export const HEAD_ACCESSORIES = [
  { id: "none", icon: "—", name: "Polos", color: "#94a3b8" },
  { id: "mahkota_emas", icon: "👑", name: "Mahkota Emas", color: "#f59e0b" },
  { id: "tiara_zamrud", icon: "💎", name: "Tiara Zamrud", color: "#10b981" },
  { id: "topi_bintang", icon: "⭐", name: "Topi Bintang", color: "#3b82f6" },
  { id: "tanduk_ksatria", icon: "🛡️", name: "Tanduk Ksatria", color: "#e2e8f0" },
  { id: "pita_cahaya", icon: "🎀", name: "Pita Cahaya", color: "#f472b6" },
  { id: "lingkar_surya", icon: "☀", name: "Lingkar Surya", color: "#fde047" },
];

export const BACK_ACCESSORIES = [
  { id: "none", icon: "—", name: "Polos", color: "#94a3b8" },
  { id: "jubah_merah", icon: "🧣", name: "Jubah Merah", color: "#dc2626" },
  { id: "jubah_biru", icon: "🧣", name: "Jubah Biru", color: "#2563eb" },
  { id: "syal_emas", icon: "🎗", name: "Syal Emas", color: "#f59e0b" },
  { id: "sayap_cahaya", icon: "🕊", name: "Sayap Cahaya", color: "#fef3c7" },
  { id: "sayap_bayang", icon: "🌙", name: "Sayap Bayang", color: "#818cf8" },
];

export const ACHIEVEMENTS = [
  { id: "ach_first_step", icon: "🏰", name: "Langkah Pertama Keluarga", desc: "Memasuki Kuil Kristal Cahaya bersama keluarga", rewardText: "8 Tampilan Dasar Terbuka" },
  { id: "ach_combat", icon: "⚔️", name: "Penjaga Pelataran", desc: "Kalahkan musuh bersama dalam gelombang tarung", rewardText: "+25 Serpihan Cahaya" },
  { id: "ach_puzzle", icon: "🧩", name: "Cendekia Dua Dunia", desc: "Selesaikan teka-teki kerja sama kuil", rewardText: "Buka Jubah Aura Zamrud (Kosmetik)" },
  { id: "ach_revive", icon: "💚", name: "Saling Menolong", desc: "Tolong anggota keluarga atau sembuhkan tim", rewardText: "Buka Lencana Birrul Walidain (Kosmetik)" },
  { id: "ach_relic", icon: "🗝️", name: "Penemu Rahasia", desc: "Temukan peti/relik rahasia di kuil", rewardText: "Buka Aura Bintang Bayang (Kosmetik)" },
  { id: "ach_boss", icon: "👑", name: "Pahlawan Kristal Cahaya", desc: "Kalahkan Panglima Kabut Kuno bersama keluarga", rewardText: "Buka Mahkota Cahaya Raja (Kosmetik)" },
];

export const CONSUMABLE_ITEMS = {
  ramuan_cahaya: {
    id: "ramuan_cahaya",
    name: "Ramuan Cahaya",
    shortName: "Ramuan +60 HP",
    icon: "🧪",
    desc: "Memulihkan +60 HP seketika",
    initialCharges: 3,
    maxCharges: 5,
  },
  kristal_sinergi: {
    id: "kristal_sinergi",
    name: "Kristal Sinergi",
    shortName: "Energi +60%",
    icon: "💎",
    desc: "Mengisi +60% Energi Jurus Keluarga & +20 HP tim",
    initialCharges: 2,
    maxCharges: 4,
  },
  bom_asap: {
    id: "bom_asap",
    name: "Bom Asap Suci",
    shortName: "Asap Stun",
    icon: "💨",
    desc: "Membuat musuh sekitar pingsan 2,8 detik (45 dmg)",
    initialCharges: 3,
    maxCharges: 5,
  },
  perisai_surya: {
    id: "perisai_surya",
    name: "Jimat Perisai Surya",
    shortName: "Perisai Tim",
    icon: "🛡️",
    desc: "Kurangi 65% serangan musuh untuk tim selama 5 detik",
    initialCharges: 2,
    maxCharges: 4,
  },
};

export function getHeroSpec(role) {
  return HERO_ROSTER[normalizeRole(role)] || HERO_ROSTER.ayah;
}

export function getAppearancesForRole(role) {
  const norm = normalizeRole(role);
  return Object.values(APPEARANCES).filter((a) => a.role === norm);
}

export function getAppearanceSpec(role, appearanceId) {
  const norm = normalizeRole(role);
  const found = APPEARANCES[appearanceId];
  if (found && found.role === norm) return found;
  const hero = getHeroSpec(norm);
  return APPEARANCES[hero.defaultAppearance] || Object.values(APPEARANCES)[0];
}

export function getWeaponSpec(role, weaponId) {
  const hero = getHeroSpec(role);
  return hero.weapons.find((w) => w.id === weaponId) || hero.weapons[0];
}

export function getArmorSpec(armorId) {
  return ARMOR_SETS[armorId] || ARMOR_SETS.zirah_kuil;
}

export function getItemSpec(itemId) {
  return CONSUMABLE_ITEMS[itemId] || CONSUMABLE_ITEMS.ramuan_cahaya;
}
