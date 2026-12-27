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
    this.anim = "idle"; // "idle" | "walk" | "run" | "jump_start" | "jump_idle" | "jump_land"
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
});

export class TempleState extends Schema {
  constructor() {
    super();
    this.roomCode = "KUIL01";
    this.hallName = "Aula Gerbang Cahaya";
    this.players = new MapSchema();
  }
}

defineTypes(TempleState, {
  roomCode: "string",
  hallName: "string",
  players: { map: PlayerState },
});
