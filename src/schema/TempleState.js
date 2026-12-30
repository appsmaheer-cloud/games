import { Schema, MapSchema, defineTypes } from "@colyseus/schema";

export class PlayerState extends Schema {
  constructor() {
    super();
    this.id = "";
    this.name = "Petualang";
    this.role = "ayah";
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.yaw = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.speed = 0;
    this.grounded = true;
    this.running = false;
    // "idle" | "walk" | "run" | "jump_start" | "jump_idle" | "jump_land"
    // | "attack1" | "attack2" | "attack3" | "coop_cast" | "hit" | "downed" | "standup" | "push" | "pull"
    this.anim = "idle";
    this.hp = 120;
    this.maxHp = 120;
    this.level = 1;
    this.xp = 0;
    this.downed = false;
    this.reviveProgress = 0;
    this.comboStep = 0;
    this.inShadow = false;
    this.weaponId = "";
    this.armorId = "zirah_kuil";
    this.appearanceId = "";
    this.cosmeticAuraId = "aura_default";
    this.headAccId = "none";
    this.backAccId = "none";
    this.weaponUpgrade = 0;
    this.armorUpgrade = 0;
    this.skillPoints = 0;
    this.unlockedSkillsJson = "[]";
    this.isBot = false;
    this.activeItemId = "ramuan_cahaya";
    this.itemCharges = 3;
    this.healCooldown = 0;
    this.shieldBuffTimer = 0;
    this.blocking = false;
  }
}

defineTypes(PlayerState, {
  id: "string",
  name: "string",
  role: "string",
  x: "float32",
  y: "float32",
  z: "float32",
  yaw: "float32",
  vx: "float32",
  vy: "float32",
  vz: "float32",
  speed: "float32",
  grounded: "boolean",
  running: "boolean",
  anim: "string",
  hp: "int16",
  maxHp: "int16",
  level: "uint8",
  xp: "uint16",
  downed: "boolean",
  reviveProgress: "float32",
  comboStep: "uint8",
  inShadow: "boolean",
  weaponId: "string",
  armorId: "string",
  appearanceId: "string",
  cosmeticAuraId: "string",
  headAccId: "string",
  backAccId: "string",
  weaponUpgrade: "uint8",
  armorUpgrade: "uint8",
  skillPoints: "uint8",
  unlockedSkillsJson: "string",
  isBot: "boolean",
  activeItemId: "string",
  itemCharges: "uint8",
  healCooldown: "uint8",
  shieldBuffTimer: "uint8",
  blocking: "boolean",
});

export class EnemyState extends Schema {
  constructor() {
    super();
    this.id = "";
    this.kind = "minion";
    this.name = "Pengintai Tulang";
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.yaw = 0;
    this.hp = 60;
    this.maxHp = 60;
    this.anim = "spawn";
  }
}

defineTypes(EnemyState, {
  id: "string",
  kind: "string",
  name: "string",
  x: "float32",
  y: "float32",
  z: "float32",
  yaw: "float32",
  hp: "int16",
  maxHp: "int16",
  anim: "string",
});

export class ProjectileState extends Schema {
  constructor() {
    super();
    this.id = "";
    this.kind = "shadow_orb";
    this.x = 0;
    this.y = 1;
    this.z = 0;
  }
}

defineTypes(ProjectileState, {
  id: "string",
  kind: "string",
  x: "float32",
  y: "float32",
  z: "float32",
});

export class PuzzleState extends Schema {
  constructor() {
    super();
    // Zona 1: Courtyard Push/Pull Heavy Block + Rolling Drum -> Courtyard Entrance Gate
    this.blockX = -5.6;
    this.blockZ = 19.6;
    this.blockFace = 0;
    this.blockSolved = false;

    this.drumX = 5.6;
    this.drumZ = 19.6;
    this.drumSolved = false;
    this.courtyardGateOpen = false;

    // Zona 2: Hold Lever -> Opens East Portcullis so Light Beam reaches Mirror 2
    this.leverHeld = false;
    this.leverLatched = false;
    this.eastGateOpen = false;
    this.mirror1Step = 0;
    this.mirror2Step = 3;
    this.mirrorSolved = false;
    this.northGateOpen = false;

    // Zona 3 & 4: Shadow Bridge + Sanctuary Twin Plates + 3-Digit Seal
    this.altarLeftOccupied = false;
    this.altarRightOccupied = false;
    this.bridgeSolved = false;

    this.lightDigit = 4;
    this.crystalDigit = 2;
    this.keypadSolved = false;
    this.lastAttempt = "";

    // Tahap 4 & 5: Boss Door Educational Quiz Seal (2 questions) + Long Campaign Chapter (1..6)
    this.chapter = 1;
    this.secretRelicFound = false;
    this.sideWavesCleared = false;
    this.sideCampfireDone = false;
    this.campfireThanksCount = 0;
    this.hintTier = 0;
    this.sealSolvedCount = 0;
    this.sealRequired = 2;
    this.bossDoorOpen = false;
    this.bossActive = false;
    this.bossPhase = 1;
    this.bossShield = false;
    this.bossHp = 0;
    this.bossMaxHp = 420;
    this.bossDefeated = false;
  }
}

defineTypes(PuzzleState, {
  blockX: "float32",
  blockZ: "float32",
  blockFace: "uint8",
  blockSolved: "boolean",
  drumX: "float32",
  drumZ: "float32",
  drumSolved: "boolean",
  courtyardGateOpen: "boolean",
  leverHeld: "boolean",
  leverLatched: "boolean",
  eastGateOpen: "boolean",
  mirror1Step: "uint8",
  mirror2Step: "uint8",
  mirrorSolved: "boolean",
  northGateOpen: "boolean",
  altarLeftOccupied: "boolean",
  altarRightOccupied: "boolean",
  bridgeSolved: "boolean",
  lightDigit: "uint8",
  crystalDigit: "uint8",
  keypadSolved: "boolean",
  lastAttempt: "string",
  chapter: "uint8",
  secretRelicFound: "boolean",
  sideWavesCleared: "boolean",
  sideCampfireDone: "boolean",
  campfireThanksCount: "uint8",
  hintTier: "uint8",
  sealSolvedCount: "uint8",
  sealRequired: "uint8",
  bossDoorOpen: "boolean",
  bossActive: "boolean",
  bossPhase: "uint8",
  bossShield: "boolean",
  bossHp: "int16",
  bossMaxHp: "int16",
  bossDefeated: "boolean",
});

export class TempleState extends Schema {
  constructor() {
    super();
    this.roomCode = "KUIL01";
    this.hallName = "Kuil Kristal Cahaya";
    this.teamEnergy = 100;
    this.familyLevel = 1;
    this.familyXp = 0;
    this.lightShards = 40;
    this.achievementsJson = '["ach_first_step"]';
    this.unlockedCosmeticsJson = '["aura_default"]';
    this.wave = 1;
    this.waveTotal = 4;
    this.waveRemaining = 4;
    this.arenaMode = false;
    this.enemiesDefeated = 0;
    this.puzzle = new PuzzleState();
    this.players = new MapSchema();
    this.enemies = new MapSchema();
    this.projectiles = new MapSchema();
  }
}

defineTypes(TempleState, {
  roomCode: "string",
  hallName: "string",
  teamEnergy: "uint8",
  familyLevel: "uint8",
  familyXp: "uint16",
  lightShards: "uint16",
  achievementsJson: "string",
  unlockedCosmeticsJson: "string",
  wave: "uint8",
  waveTotal: "uint8",
  waveRemaining: "uint8",
  arenaMode: "boolean",
  enemiesDefeated: "uint16",
  puzzle: PuzzleState,
  players: { map: PlayerState },
  enemies: { map: EnemyState },
  projectiles: { map: ProjectileState },
});
