import colyseus from "colyseus";
import RAPIER from "@dimforge/rapier3d-compat";
const { Room } = colyseus;
import { TempleState, PlayerState } from "../schema/TempleState.js";
import {
  SPAWN_POINTS,
  STATIC_COLLIDERS,
  STAIR_RAMP,
  STAIR_WALLS,
} from "../physics/HallLayout.js";

let rapierReadyPromise = null;
function ensureRapier() {
  if (!rapierReadyPromise) {
    rapierReadyPromise = RAPIER.init();
  }
  return rapierReadyPromise;
}

const VALID_ROLES = ["ayah", "anak", "pemanah"];
const DEFAULT_NAMES = {
  ayah: "Ayah",
  anak: "Anak",
  pemanah: "Pemanah",
};

const MOVE_CONFIG = {
  walkSpeed: 4.3,
  runSpeed: 7.4,
  accel: 26.0,
  decel: 22.0,
  airAccel: 11.0,
  turnSpeed: 10.5,
  gravity: -23.0,
  jumpVelocity: 9.2,
  capsuleHalfHeight: 0.55,
  capsuleRadius: 0.42,
};

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function approach(current, target, maxDelta) {
  const diff = target - current;
  if (Math.abs(diff) <= maxDelta) return target;
  return current + Math.sign(diff) * maxDelta;
}

export class TempleRoom extends Room {
  async onCreate(options) {
    this.maxClients = 3;
    const roomCode = String(options?.roomCode || "KUIL01")
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, "")
      .slice(0, 12) || "KUIL01";

    this.setMetadata({ roomCode });
    this.setState(new TempleState());
    this.state.roomCode = roomCode;

    await ensureRapier();
    this.world = new RAPIER.World({ x: 0.0, y: MOVE_CONFIG.gravity, z: 0.0 });
    this.bodies = new Map();
    this.inputs = new Map();

    this.buildStaticWorld();

    this.onMessage("input", (client, data) => {
      const inp = this.inputs.get(client.sessionId);
      if (!inp || !data || typeof data !== "object") return;
      const mx = Number(data.mx) || 0;
      const mz = Number(data.mz) || 0;
      const len = Math.hypot(mx, mz);
      inp.mx = len > 1 ? mx / len : mx;
      inp.mz = len > 1 ? mz / len : mz;
      inp.run = Boolean(data.run);
      if (data.jump) {
        inp.jumpQueued = true;
      }
    });

    this.setPatchRate(50); // 20 Hz state sync
    this.setSimulationInterval((dtMs) => this.stepSimulation(dtMs / 1000), 1000 / 60);
  }

  buildStaticWorld() {
    const addBox = (b) => {
      const desc = RAPIER.ColliderDesc.cuboid(b.hx, b.hy, b.hz).setTranslation(
        b.cx,
        b.cy,
        b.cz
      );
      if (b.rotX) {
        const half = b.rotX / 2;
        desc.setRotation({ x: Math.sin(half), y: 0, z: 0, w: Math.cos(half) });
      }
      this.world.createCollider(desc);
    };

    for (const b of STATIC_COLLIDERS) addBox(b);
    addBox(STAIR_RAMP);
    for (const b of STAIR_WALLS) addBox(b);
  }

  pickAvailableRole(requested) {
    const taken = new Set();
    this.state.players.forEach((p) => taken.add(p.role));
    const req = String(requested || "").toLowerCase();
    if (VALID_ROLES.includes(req) && !taken.has(req)) {
      return req;
    }
    for (const r of VALID_ROLES) {
      if (!taken.has(r)) return r;
    }
    return "pemanah";
  }

  onJoin(client, options) {
    const role = this.pickAvailableRole(options?.role);
    const rawName = String(options?.name || "").trim().slice(0, 18);
    const name = rawName || DEFAULT_NAMES[role] || "Petualang";
    const spawn = SPAWN_POINTS[role] || SPAWN_POINTS.ayah;

    const player = new PlayerState();
    player.id = client.sessionId;
    player.name = name;
    player.role = role;
    player.x = spawn.x;
    player.y = spawn.y;
    player.z = spawn.z;
    player.yaw = spawn.yaw;
    player.grounded = true;
    player.anim = "idle";
    this.state.players.set(client.sessionId, player);

    const centerY = spawn.y + MOVE_CONFIG.capsuleHalfHeight + MOVE_CONFIG.capsuleRadius;
    const rbDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      spawn.x,
      centerY,
      spawn.z
    );
    const body = this.world.createRigidBody(rbDesc);
    const colDesc = RAPIER.ColliderDesc.capsule(
      MOVE_CONFIG.capsuleHalfHeight,
      MOVE_CONFIG.capsuleRadius
    );
    const collider = this.world.createCollider(colDesc, body);

    const controller = this.world.createCharacterController(0.08);
    controller.setUp({ x: 0, y: 1, z: 0 });
    controller.setMaxSlopeClimbAngle((55 * Math.PI) / 180);
    controller.setMinSlopeSlideAngle((62 * Math.PI) / 180);
    controller.enableAutostep(0.5, 0.25, true);
    controller.enableSnapToGround(0.4);
    controller.setApplyImpulsesToDynamicBodies(true);

    this.bodies.set(client.sessionId, {
      body,
      collider,
      controller,
      vx: 0,
      vy: 0,
      vz: 0,
      wasGrounded: true,
      landTimer: 0,
      jumpStartTimer: 0,
    });

    this.inputs.set(client.sessionId, {
      mx: 0,
      mz: 0,
      run: false,
      jumpQueued: false,
    });
  }

  onLeave(client) {
    const phys = this.bodies.get(client.sessionId);
    if (phys) {
      this.world.removeCharacterController(phys.controller);
      this.world.removeRigidBody(phys.body);
      this.bodies.delete(client.sessionId);
    }
    this.inputs.delete(client.sessionId);
    this.state.players.delete(client.sessionId);
  }

  stepSimulation(dt) {
    const clampedDt = Math.min(Math.max(dt, 0.001), 0.05);

    this.state.players.forEach((player, sessionId) => {
      const phys = this.bodies.get(sessionId);
      const inp = this.inputs.get(sessionId);
      if (!phys || !inp) return;

      const maxSpd = inp.run ? MOVE_CONFIG.runSpeed : MOVE_CONFIG.walkSpeed;
      const targetVx = inp.mx * maxSpd;
      const targetVz = inp.mz * maxSpd;
      const hasInput = Math.hypot(inp.mx, inp.mz) > 0.05;

      const rate = !phys.wasGrounded
        ? MOVE_CONFIG.airAccel
        : hasInput
        ? MOVE_CONFIG.accel
        : MOVE_CONFIG.decel;

      phys.vx = approach(phys.vx, targetVx, rate * clampedDt);
      phys.vz = approach(phys.vz, targetVz, rate * clampedDt);

      // Jump impulse when grounded
      if (inp.jumpQueued && phys.wasGrounded) {
        phys.vy = MOVE_CONFIG.jumpVelocity;
        phys.jumpStartTimer = 0.2;
        phys.wasGrounded = false;
      }
      inp.jumpQueued = false;

      // Gravity
      phys.vy += MOVE_CONFIG.gravity * clampedDt;
      if (phys.vy < -28) phys.vy = -28;

      const desired = {
        x: phys.vx * clampedDt,
        y: phys.vy * clampedDt,
        z: phys.vz * clampedDt,
      };

      phys.controller.computeColliderMovement(phys.collider, desired);
      const corrected = phys.controller.computedMovement();
      const grounded = phys.controller.computedGrounded();

      const cur = phys.body.translation();
      const nextX = cur.x + corrected.x;
      const nextY = cur.y + corrected.y;
      const nextZ = cur.z + corrected.z;
      phys.body.setNextKinematicTranslation({ x: nextX, y: nextY, z: nextZ });

      // Landing detection
      if (grounded && !phys.wasGrounded && phys.vy < -2.5) {
        phys.landTimer = 0.22;
      }
      if (grounded && phys.vy < 0) {
        phys.vy = -0.5;
      }

      if (phys.landTimer > 0) phys.landTimer = Math.max(0, phys.landTimer - clampedDt);
      if (phys.jumpStartTimer > 0) phys.jumpStartTimer = Math.max(0, phys.jumpStartTimer - clampedDt);

      // Actual horizontal speed after collision
      const actualVx = corrected.x / clampedDt;
      const actualVz = corrected.z / clampedDt;
      const horizSpeed = Math.hypot(actualVx, actualVz);

      // Gradual body turning toward movement direction
      if (hasInput) {
        const targetYaw = Math.atan2(inp.mx, inp.mz);
        const diff = normalizeAngle(targetYaw - player.yaw);
        const maxTurn = MOVE_CONFIG.turnSpeed * clampedDt;
        if (Math.abs(diff) <= maxTurn) {
          player.yaw = targetYaw;
        } else {
          player.yaw = normalizeAngle(player.yaw + Math.sign(diff) * maxTurn);
        }
      }

      // Authoritative animation state
      let anim = "idle";
      if (!grounded) {
        anim = phys.jumpStartTimer > 0 ? "jump_start" : "jump_idle";
      } else if (phys.landTimer > 0 && horizSpeed < 1.2) {
        anim = "jump_land";
      } else if (horizSpeed > 5.2) {
        anim = "run";
      } else if (horizSpeed > 0.35) {
        anim = "walk";
      } else {
        anim = "idle";
      }

      phys.wasGrounded = grounded;

      // Sync to Colyseus schema (feet position y)
      const footOffset = MOVE_CONFIG.capsuleHalfHeight + MOVE_CONFIG.capsuleRadius;
      player.x = nextX;
      player.y = nextY - footOffset;
      player.z = nextZ;
      player.vx = actualVx;
      player.vy = phys.vy;
      player.vz = actualVz;
      player.speed = horizSpeed;
      player.grounded = grounded;
      player.running = inp.run && horizSpeed > 5.0;
      player.anim = anim;
    });

    this.world.step();
  }

  onDispose() {
    if (this.world) {
      this.world.free();
      this.world = null;
    }
  }
}
