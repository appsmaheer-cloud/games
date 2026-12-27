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
    // | "attack1" | "attack2" | "attack3" | "coop_cast" | "hit" | "downed" | "standup"
    this.anim = "idle";
    this.hp = 120;
    this.maxHp = 120;
    this.downed = false;
    this.reviveProgress = 0; // 0..1
    this.comboStep = 0; // 0..3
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
});

export class EnemyState extends Schema {
  constructor() {
    super();
    this.id = "";
    this.kind = "minion"; // "minion" | "warrior" | "mage"
    this.name = "Pengintai Tulang";
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.yaw = 0;
    this.hp = 60;
    this.maxHp = 60;
    // "spawn" | "idle" | "walk" | "run" | "attack" | "hit" | "death"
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
    this.kind = "shadow_orb"; // "shadow_orb" | "light_bolt" | "arrow_dart"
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

export class TempleState extends Schema {
  constructor() {
    super();
    this.roomCode = "KUIL01";
    this.hallName = "Aula Gerbang Cahaya";
    this.teamEnergy = 100; // 0..100 for Jurus Gabungan
    this.wave = 1;
    this.enemiesDefeated = 0;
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
  players: { map: PlayerState },
  enemies: { map: EnemyState },
  projectiles: { map: ProjectileState },
});
