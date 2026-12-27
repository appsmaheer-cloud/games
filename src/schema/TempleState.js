import { Schema, MapSchema, defineTypes } from "@colyseus/schema";

export class PlayerState extends Schema {
  constructor() {
    super();
    this.id = "";
    this.name = "Petualang";
    this.role = "ayah"; // "ayah" | "anak" | "pemanah"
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
    // | "attack1" | "attack2" | "attack3" | "coop_cast" | "hit" | "downed" | "standup" | "push"
    this.anim = "idle";
    this.hp = 120;
    this.maxHp = 120;
    this.downed = false;
    this.reviveProgress = 0;
    this.comboStep = 0;
    this.inShadow = false; // True when Anak shifts into Dunia Bayang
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
  downed: "boolean",
  reviveProgress: "float32",
  comboStep: "uint8",
  inShadow: "boolean",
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
    // Puzzle 1: Heavy Block -> Plate
    this.blockX = -8.4;
    this.blockZ = 4.6;
    this.blockSolved = false;

    // Puzzle 2: Lever held -> East Gate -> Inner Latch
    this.leverHeld = false;
    this.leverLatched = false;
    this.eastGateOpen = false;

    // Puzzle 4: Two rotating mirrors (0..7 steps of 45 deg)
    this.mirror1Step = 0;
    this.mirror2Step = 3;
    this.mirrorSolved = false;

    // North Balcony Gate (unlocks when blockSolved && leverLatched && mirrorSolved)
    this.northGateOpen = false;

    // Puzzle 3: Invisible Shadow Bridge + Twin Altar Plates
    this.altarLeftOccupied = false;
    this.altarRightOccupied = false;
    this.bridgeSolved = false;

    // Puzzle 5: Dual-World 3-Digit Code Lock
    this.lightDigit = 4; // Visible in Light World
    this.crystalDigit = 8; // Visible when Mirror + Bridge solved
    this.keypadSolved = false;
    this.lastAttempt = "";
  }
}

defineTypes(PuzzleState, {
  blockX: "float32",
  blockZ: "float32",
  blockSolved: "boolean",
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
});

export class TempleState extends Schema {
  constructor() {
    super();
    this.roomCode = "KUIL01";
    this.hallName = "Aula & Jurang Dua Dunia";
    this.teamEnergy = 100;
    this.wave = 1;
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
  wave: "uint8",
  enemiesDefeated: "uint16",
  puzzle: PuzzleState,
  players: { map: PlayerState },
  enemies: { map: EnemyState },
  projectiles: { map: ProjectileState },
});
