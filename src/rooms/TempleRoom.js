import colyseus from "colyseus";
import RAPIER from "@dimforge/rapier3d-compat";
import {
  TempleState,
  PlayerState,
  EnemyState,
  ProjectileState,
} from "../schema/TempleState.js";
import {
  HALL_BOUNDS,
  SPAWN_POINTS,
  PUZZLE_POS,
  STATIC_COLLIDERS,
  STAIR_RAMP,
  STAIR_WALLS,
} from "../physics/HallLayout.js";

const { Room } = colyseus;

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

const ROLE_STATS = {
  ayah: {
    maxHp: 135,
    range: 2.55,
    arcCos: 0.15,
    damage: [24, 28, 42],
    knockback: [2.4, 2.8, 5.2],
    projectileOn3: null,
  },
  anak: {
    maxHp: 100,
    range: 2.6,
    arcCos: 0.2,
    damage: [18, 22, 34],
    knockback: [1.8, 2.2, 4.0],
    projectileOn3: "light_bolt",
  },
  pemanah: {
    maxHp: 110,
    range: 2.45,
    arcCos: 0.2,
    damage: [20, 24, 36],
    knockback: [1.9, 2.3, 4.2],
    projectileOn3: "arrow_dart",
  },
};

const ENEMY_TYPES = {
  minion: {
    name: "Pengintai Tulang",
    maxHp: 65,
    speed: 3.35,
    attackRange: 1.75,
    windup: 0.35,
    duration: 0.72,
    cooldown: 1.25,
    damage: 11,
  },
  warrior: {
    name: "Penjaga Perisai",
    maxHp: 125,
    speed: 2.35,
    attackRange: 2.05,
    windup: 0.52,
    duration: 0.95,
    cooldown: 1.75,
    damage: 18,
  },
  mage: {
    name: "Perapal Bayang",
    maxHp: 75,
    speed: 2.5,
    preferredMin: 5.2,
    preferredMax: 7.8,
    attackRange: 9.5,
    windup: 0.5,
    duration: 0.9,
    cooldown: 2.3,
    damage: 14,
    ranged: true,
  },
};

const MOVE_CONFIG = {
  walkSpeed: 4.3,
  runSpeed: 7.4,
  pushSpeed: 3.1,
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

function setKinematicPos(body, x, y, z) {
  const pos = { x, y, z };
  body.setTranslation(pos, true);
  body.setNextKinematicTranslation(pos);
}

export class TempleRoom extends Room {
  async onCreate(options) {
    this.maxClients = 3;
    const roomCode =
      String(options?.roomCode || "KUIL01")
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, "")
        .slice(0, 12) || "KUIL01";

    this.setMetadata({ roomCode });
    this.setState(new TempleState());
    this.state.roomCode = roomCode;

    // Generate deterministic or random 3-digit Dual-World Seal Code (digits 1..9)
    // Secret Shadow Digit is ONLY sent privately to Anak when inShadow === true!
    this.state.puzzle.lightDigit = 4;
    this.shadowDigitSecret = 7;
    this.state.puzzle.crystalDigit = 2;

    await ensureRapier();
    this.world = new RAPIER.World({ x: 0.0, y: MOVE_CONFIG.gravity, z: 0.0 });
    this.bodies = new Map();
    this.inputs = new Map();
    this.enemyActors = new Map();
    this.projActors = new Map();
    this.enemySeq = 0;
    this.projSeq = 0;
    this.allDownTimer = 0;

    this.buildStaticWorld();
    this.buildDynamicPuzzleBodies();
    this.spawnWave(1);

    // Player movement & combat inputs
    this.onMessage("input", (client, data) => {
      const inp = this.inputs.get(client.sessionId);
      if (!inp || !data || typeof data !== "object") return;
      const mx = Number(data.mx) || 0;
      const mz = Number(data.mz) || 0;
      const len = Math.hypot(mx, mz);
      inp.mx = len > 1 ? mx / len : mx;
      inp.mz = len > 1 ? mz / len : mz;
      inp.run = Boolean(data.run);
      inp.revive = Boolean(data.revive);
      inp.holdInteract = Boolean(data.holdInteract);
      if (data.jump) inp.jumpQueued = true;
      if (data.attack) inp.attackQueued = true;
      if (data.coop) inp.coopQueued = true;
      if (data.interact) inp.interactQueued = true;
    });

    // Toggle Shadow World (exclusively for Anak / Penyihir Cilik!)
    this.onMessage("toggle_shadow", (client) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || player.downed) return;
      if (player.role !== "anak") {
        client.send("puzzle_notice", {
          text: "Hanya Anak (Penyihir Cilik) yang dapat melihat & masuk Dunia Bayang!",
        });
        return;
      }
      player.inShadow = !player.inShadow;
      client.send("shadow_secret", {
        inShadow: player.inShadow,
        shadowDigit: player.inShadow ? this.shadowDigitSecret : null,
        mirror2TargetStep: player.inShadow ? PUZZLE_POS.mirror2.targetStep : null,
      });
      this.broadcast("combat_event", {
        type: "shadow_shift",
        playerId: client.sessionId,
        name: player.name,
        inShadow: player.inShadow,
        x: player.x,
        y: player.y,
        z: player.z,
      });
    });

    // Family Co-op Chat (for guiding Ayah across the Shadow Bridge & sharing digits)
    this.onMessage("chat", (client, data) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      const text = String(data?.text || "")
        .trim()
        .slice(0, 90);
      if (!text) return;
      this.broadcast("chat_msg", {
        senderId: client.sessionId,
        name: player.name,
        role: player.role,
        text,
      });
    });

    // Submit 3-Digit Dual-World Keypad Code
    this.onMessage("submit_code", (client, data) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || player.downed) return;
      const pz = this.state.puzzle;
      if (!pz.bridgeSolved) {
        client.send("puzzle_notice", {
          text: "Seberangi Jembatan Bayang bersama temanmu dan injak 2 Pelat Altar dulu!",
        });
        return;
      }
      const dist = Math.hypot(
        player.x - PUZZLE_POS.keypadAltar.x,
        player.z - PUZZLE_POS.keypadAltar.z
      );
      if (dist > 4.2) {
        client.send("puzzle_notice", {
          text: "Dekati Altar Kunci Segel di ujung utara terlebih dahulu.",
        });
        return;
      }
      const code = String(data?.code || "").replace(/\D/g, "").slice(0, 3);
      pz.lastAttempt = code;
      const expected = `${pz.lightDigit}${this.shadowDigitSecret}${pz.crystalDigit}`;
      if (code === expected) {
        pz.keypadSolved = true;
        this.broadcast("combat_event", {
          type: "all_puzzles_solved",
          code,
          solver: player.name,
        });
      } else {
        client.send("puzzle_notice", {
          text: `Kode ${code || "---"} belum tepat. Gabungkan Angka Cahaya, Angka Bayang (dilihat Anak), dan Angka Kristal!`,
        });
      }
    });

    // Contextual Hint Button ("Ada tombol petunjuk dan ulang agar tidak buntu")
    this.onMessage("request_hint", (client) => {
      client.send("puzzle_notice", { text: this.getCurrentHint() });
    });

    // Reset Active Puzzle Button ("Ulang agar tidak buntu")
    this.onMessage("reset_puzzle", (client) => {
      this.resetPuzzleProgress();
      this.broadcast("puzzle_notice", {
        text: "Teka-teki dikembalikan ke posisi aman oleh keluarga.",
      });
    });

    this.onMessage("reset_wave", () => {
      this.resetPartyAndWave(this.state.wave || 1);
    });

    // Test & debug helpers
    this.onMessage("debug_combat", (client, data) => {
      if (!data || typeof data !== "object") return;
      if (data.action === "force_down") {
        const targetId = data.targetId || client.sessionId;
        this.applyDamageToPlayer(targetId, 999);
      } else if (data.action === "fill_energy") {
        this.state.teamEnergy = 100;
      } else if (data.action === "spawn_wave") {
        this.spawnWave(Number(data.wave) || 1);
      } else if (data.action === "clear_enemies") {
        this.clearEnemiesAndProjectiles();
      } else if (data.action === "teleport") {
        const phys = this.bodies.get(client.sessionId);
        const p = this.state.players.get(client.sessionId);
        if (phys && p) {
          const footOffset = MOVE_CONFIG.capsuleHalfHeight + MOVE_CONFIG.capsuleRadius;
          const tx = Number(data.x) || 0;
          const ty = Number(data.y) || 0.15;
          const tz = Number(data.z) || 0;
          setKinematicPos(phys.body, tx, ty + footOffset, tz);
          phys.vx = 0;
          phys.vy = 0;
          phys.vz = 0;
          p.x = tx;
          p.y = ty;
          p.z = tz;
        }
      }
    });

    this.setPatchRate(50);
    this.setSimulationInterval((dtMs) => this.stepSimulation(dtMs / 1000), 1000 / 60);
  }

  getCurrentHint() {
    const pz = this.state.puzzle;
    if (!pz.blockSolved) {
      return "Petunjuk 1/5: Minta Ayah (Ksatria) mendorong Balok Raksasa di sisi kiri aula menuju Pelat Emas di utaranya!";
    }
    if (!pz.leverLatched) {
      return "Petunjuk 2/5: Satu pemain tahan Tuas di kanan aula agar jeruji terbuka, sementara teman menyeberang menginjak Pengait di dalam!";
    }
    if (!pz.mirrorSolved) {
      return "Petunjuk 3/5: Putar Cermin 1 & Cermin 2 (tombol G) agar sinar matahari memantul ke Kristal Balkon! Anak bisa melihat arah sasaran Cermin 2 di Dunia Bayang (Q).";
    }
    if (!pz.bridgeSolved) {
      return "Petunjuk 4/5: Gerbang Utara terbuka! Anak masuk Dunia Bayang (Q) untuk melihat Jembatan Bayang, lalu pandu Ayah lewat Obrolan ke 2 Pelat Altar Seberang!";
    }
    if (!pz.keypadSolved) {
      return "Petunjuk 5/5: Masukkan 3 angka pada Segel Altar (G): Digit 1 di Prasasti Cahaya (kiri balkon), Digit 2 di Prasasti Bayang (kanan balkon, khusus Anak), Digit 3 di Kristal Fokus!";
    }
    return "Semua segel Tahap 3 telah terbuka! Kalian tim keluarga yang hebat!";
  }

  buildStaticWorld() {
    const worldGroup = (0x0001 << 16) | 0xffff;
    const addBox = (b) => {
      const desc = RAPIER.ColliderDesc.cuboid(b.hx, b.hy, b.hz)
        .setTranslation(b.cx, b.cy, b.cz)
        .setCollisionGroups(worldGroup);
      if (b.rotX) {
        const half = b.rotX / 2;
        desc.setRotation({ x: Math.sin(half), y: 0, z: 0, w: Math.cos(half) });
      }
      this.world.createCollider(desc);
    };

    for (const b of STATIC_COLLIDERS) addBox(b);
    for (const seg of PUZZLE_POS.shadowBridgeSegments) addBox(seg);
    addBox(STAIR_RAMP);
    for (const b of STAIR_WALLS) addBox(b);
  }

  buildDynamicPuzzleBodies() {
    const worldGroup = (0x0001 << 16) | 0xffff;

    // 1. Movable Heavy Block
    const bPos = PUZZLE_POS.blockStart;
    this.blockBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(bPos.x, 1.05, bPos.z)
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(
        PUZZLE_POS.blockHalfSize,
        1.05,
        PUZZLE_POS.blockHalfSize
      ).setCollisionGroups(worldGroup),
      this.blockBody
    );

    // 2. East Alcove Gate (moves down below floor when open)
    const eg = PUZZLE_POS.eastGateCollider;
    this.eastGateBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(eg.cx, eg.cy, eg.cz)
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(eg.hx, eg.hy, eg.hz).setCollisionGroups(worldGroup),
      this.eastGateBody
    );

    // 3. North Balcony Doorway Gate (moves down/aside when open)
    const ng = PUZZLE_POS.northGateCollider;
    this.northGateBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(ng.cx, ng.cy, ng.cz)
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(ng.hx, ng.hy, ng.hz).setCollisionGroups(worldGroup),
      this.northGateBody
    );
  }

  resetPuzzleProgress() {
    const pz = this.state.puzzle;
    if (!pz.northGateOpen) {
      // Reset Hall puzzles (Block & Mirrors; keep latch if already latched unless unsolved)
      pz.blockX = PUZZLE_POS.blockStart.x;
      pz.blockZ = PUZZLE_POS.blockStart.z;
      pz.blockSolved = false;
      setKinematicPos(this.blockBody, pz.blockX, 1.05, pz.blockZ);
      pz.mirror1Step = 0;
      pz.mirror2Step = 3;
      pz.mirrorSolved = false;
    } else {
      // Bring any chasm travelers safely back to North Balcony edge
      const footOffset = MOVE_CONFIG.capsuleHalfHeight + MOVE_CONFIG.capsuleRadius;
      let idx = 0;
      this.state.players.forEach((p, id) => {
        if (p.z < -13.0) {
          const sx = (idx - 0.5) * 1.6;
          p.x = sx;
          p.y = 4.15;
          p.z = -12.4;
          const phys = this.bodies.get(id);
          if (phys) {
            setKinematicPos(phys.body, sx, 4.15 + footOffset, -12.4);
            phys.vx = 0;
            phys.vy = 0;
            phys.vz = 0;
          }
          idx++;
        }
      });
    }
  }

  clearEnemiesAndProjectiles() {
    this.enemyActors.forEach((actor) => {
      this.world.removeCharacterController(actor.controller);
      this.world.removeRigidBody(actor.body);
    });
    this.enemyActors.clear();
    this.state.enemies.clear();
    this.projActors.clear();
    this.state.projectiles.clear();
  }

  spawnEnemy(kind, x, y, z, yaw = 0) {
    const spec = ENEMY_TYPES[kind] || ENEMY_TYPES.minion;
    const id = `e_${++this.enemySeq}`;
    const st = new EnemyState();
    st.id = id;
    st.kind = kind;
    st.name = spec.name;
    st.x = x;
    st.y = y;
    st.z = z;
    st.yaw = yaw;
    st.hp = spec.maxHp;
    st.maxHp = spec.maxHp;
    st.anim = "spawn";
    this.state.enemies.set(id, st);

    const footOffset = MOVE_CONFIG.capsuleHalfHeight + MOVE_CONFIG.capsuleRadius;
    const rbDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      x,
      y + footOffset,
      z
    );
    const body = this.world.createRigidBody(rbDesc);
    const colDesc = RAPIER.ColliderDesc.capsule(
      MOVE_CONFIG.capsuleHalfHeight,
      MOVE_CONFIG.capsuleRadius
    ).setCollisionGroups((0x0004 << 16) | 0x0005);
    const collider = this.world.createCollider(colDesc, body);
    const controller = this.world.createCharacterController(0.08);
    controller.setUp({ x: 0, y: 1, z: 0 });
    controller.setMaxSlopeClimbAngle((55 * Math.PI) / 180);
    controller.setMinSlopeSlideAngle((62 * Math.PI) / 180);
    controller.enableAutostep(0.5, 0.25, true);
    controller.enableSnapToGround(0.4);

    this.enemyActors.set(id, {
      id,
      kind,
      spec,
      body,
      collider,
      controller,
      vx: 0,
      vy: 0,
      vz: 0,
      knockVx: 0,
      knockVz: 0,
      spawnTimer: 0.7,
      hitTimer: 0,
      hitstopTimer: 0,
      stunTimer: 0,
      attackTimer: 0,
      attackStruck: false,
      cooldownTimer: 0.6 + Math.random() * 0.6,
      deathTimer: 0,
      dying: false,
    });
    return id;
  }

  spawnWave(waveNum = 1) {
    this.clearEnemiesAndProjectiles();
    this.state.wave = waveNum;

    const layout = [
      { kind: "minion", x: -3.6, y: 0.15, z: -0.4, yaw: 0 },
      { kind: "warrior", x: 2.6, y: 0.15, z: -1.1, yaw: 0 },
      { kind: "minion", x: 4.2, y: 0.15, z: 1.0, yaw: 0 },
      { kind: "mage", x: -2.8, y: 4.15, z: -8.2, yaw: 0 },
    ];

    if (waveNum >= 2) {
      layout.push({ kind: "warrior", x: -4.4, y: 4.15, z: -8.2, yaw: 0 });
      layout.push({ kind: "mage", x: 4.6, y: 4.15, z: -8.2, yaw: 0 });
    }

    for (const item of layout) {
      this.spawnEnemy(item.kind, item.x, item.y, item.z, item.yaw);
    }
  }

  resetPartyAndWave(waveNum = 1) {
    this.state.teamEnergy = 100;
    this.state.players.forEach((p, id) => {
      const spawn = SPAWN_POINTS[p.role] || SPAWN_POINTS.ayah;
      const stats = ROLE_STATS[p.role] || ROLE_STATS.ayah;
      p.hp = stats.maxHp;
      p.maxHp = stats.maxHp;
      p.downed = false;
      p.reviveProgress = 0;
      p.comboStep = 0;
      p.anim = "idle";
      p.x = spawn.x;
      p.y = spawn.y;
      p.z = spawn.z;
      p.yaw = spawn.yaw;
      const phys = this.bodies.get(id);
      if (phys) {
        const footOffset = MOVE_CONFIG.capsuleHalfHeight + MOVE_CONFIG.capsuleRadius;
        setKinematicPos(phys.body, spawn.x, spawn.y + footOffset, spawn.z);
        phys.vx = 0;
        phys.vy = 0;
        phys.vz = 0;
        phys.attackTimer = 0;
        phys.hitTimer = 0;
        phys.standupTimer = 0;
      }
    });
    this.spawnWave(waveNum);
    this.broadcast("combat_event", { type: "wave_start", wave: waveNum });
  }

  pickAvailableRole(requested) {
    const taken = new Set();
    this.state.players.forEach((p) => taken.add(p.role));
    const req = String(requested || "").toLowerCase();
    if (VALID_ROLES.includes(req) && !taken.has(req)) return req;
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
    const stats = ROLE_STATS[role] || ROLE_STATS.ayah;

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
    player.hp = stats.maxHp;
    player.maxHp = stats.maxHp;
    player.downed = false;
    player.reviveProgress = 0;
    player.comboStep = 0;
    player.inShadow = false;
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
    ).setCollisionGroups((0x0002 << 16) | 0x0001);
    const collider = this.world.createCollider(colDesc, body);

    const controller = this.world.createCharacterController(0.08);
    controller.setUp({ x: 0, y: 1, z: 0 });
    controller.setMaxSlopeClimbAngle((55 * Math.PI) / 180);
    controller.setMinSlopeSlideAngle((62 * Math.PI) / 180);
    controller.enableAutostep(0.5, 0.25, true);
    controller.enableSnapToGround(0.4);
    controller.setApplyImpulsesToDynamicBodies(true);

    this.bodies.set(client.sessionId, {
      client,
      body,
      collider,
      controller,
      vx: 0,
      vy: 0,
      vz: 0,
      wasGrounded: true,
      landTimer: 0,
      jumpStartTimer: 0,
      comboStep: 0,
      comboWindowTimer: 0,
      attackTimer: 0,
      attackWindupTimer: 0,
      attackStruck: false,
      queuedNextCombo: false,
      hitstopTimer: 0,
      hitTimer: 0,
      invulnTimer: 1.0,
      coopTimer: 0,
      standupTimer: 0,
      pushingTimer: 0,
      pushNoticeCooldown: 0,
    });

    this.inputs.set(client.sessionId, {
      mx: 0,
      mz: 0,
      run: false,
      revive: false,
      holdInteract: false,
      jumpQueued: false,
      attackQueued: false,
      coopQueued: false,
      interactQueued: false,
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

  spawnProjectile(kind, x, y, z, dirX, dirY, dirZ, speed, damage, fromPlayerId = null) {
    const id = `pr_${++this.projSeq}`;
    const p = new ProjectileState();
    p.id = id;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.z = z;
    this.state.projectiles.set(id, p);

    const len = Math.hypot(dirX, dirY, dirZ) || 1;
    this.projActors.set(id, {
      id,
      kind,
      vx: (dirX / len) * speed,
      vy: (dirY / len) * speed,
      vz: (dirZ / len) * speed,
      damage,
      fromPlayerId,
      ttl: 3.2,
    });
  }

  applyDamageToEnemy(enemyId, dmg, knockDirX, knockDirZ, knockSpeed, attackerId, comboStep = 1) {
    const st = this.state.enemies.get(enemyId);
    const actor = this.enemyActors.get(enemyId);
    if (!st || !actor || actor.dying) return false;

    st.hp = Math.max(0, st.hp - dmg);
    actor.hitstopTimer = 0.08;
    actor.hitTimer = 0.3;
    actor.attackTimer = 0;
    const kLen = Math.hypot(knockDirX, knockDirZ) || 1;
    actor.knockVx = (knockDirX / kLen) * knockSpeed;
    actor.knockVz = (knockDirZ / kLen) * knockSpeed;

    this.state.teamEnergy = Math.min(100, this.state.teamEnergy + 14);

    this.broadcast("combat_event", {
      type: "hit",
      x: st.x,
      y: st.y + 1.1,
      z: st.z,
      dmg,
      comboStep,
      attackerId,
      targetId: enemyId,
    });

    if (st.hp <= 0) {
      actor.dying = true;
      actor.deathTimer = 0.72;
      st.anim = "death";
      this.state.enemiesDefeated += 1;
    } else {
      st.anim = "hit";
    }
    return true;
  }

  applyDamageToPlayer(sessionId, dmg) {
    const player = this.state.players.get(sessionId);
    const phys = this.bodies.get(sessionId);
    if (!player || !phys || player.downed || phys.invulnTimer > 0) return false;

    player.hp = Math.max(0, player.hp - dmg);
    phys.invulnTimer = 0.65;
    phys.attackTimer = 0;
    phys.queuedNextCombo = false;

    this.broadcast("combat_event", {
      type: "player_hit",
      x: player.x,
      y: player.y + 1.1,
      z: player.z,
      targetId: sessionId,
      dmg,
    });

    if (player.hp <= 0) {
      player.downed = true;
      player.reviveProgress = 0;
      player.comboStep = 0;
      player.anim = "downed";
      this.broadcast("combat_event", {
        type: "player_downed",
        targetId: sessionId,
        name: player.name,
        x: player.x,
        y: player.y,
        z: player.z,
      });
    } else {
      phys.hitTimer = 0.32;
      player.anim = "hit";
    }
    return true;
  }

  performPlayerStrike(sessionId, player, phys) {
    const stats = ROLE_STATS[player.role] || ROLE_STATS.ayah;
    const idx = Math.min(Math.max(phys.comboStep - 1, 0), 2);
    const dmg = stats.damage[idx];
    const knock = stats.knockback[idx];

    let aimYaw = player.yaw;
    let bestDist = 4.6;
    this.state.enemies.forEach((en, eid) => {
      const act = this.enemyActors.get(eid);
      if (!act || act.dying) return;
      const dx = en.x - player.x;
      const dz = en.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist < bestDist && Math.abs(en.y - player.y) < 2.2) {
        const toAngle = Math.atan2(dx, dz);
        if (Math.abs(normalizeAngle(toAngle - player.yaw)) < 1.35) {
          bestDist = dist;
          aimYaw = toAngle;
        }
      }
    });
    player.yaw = aimYaw;

    const fwdX = Math.sin(aimYaw);
    const fwdZ = Math.cos(aimYaw);
    let hitAny = false;

    this.state.enemies.forEach((en, eid) => {
      const act = this.enemyActors.get(eid);
      if (!act || act.dying) return;
      const dx = en.x - player.x;
      const dz = en.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > stats.range || Math.abs(en.y - player.y) > 2.0) return;
      const dot = dist < 0.65 ? 1 : (dx / dist) * fwdX + (dz / dist) * fwdZ;
      if (dot >= stats.arcCos) {
        if (this.applyDamageToEnemy(eid, dmg, dx || fwdX, dz || fwdZ, knock, sessionId, phys.comboStep)) {
          hitAny = true;
        }
      }
    });

    if (player.role === "anak" || (stats.projectileOn3 && phys.comboStep === 3)) {
      const pKind = player.role === "anak" ? "light_bolt" : "arrow_dart";
      const pDmg = phys.comboStep === 3 ? dmg : Math.round(dmg * 0.85);
      this.spawnProjectile(
        pKind,
        player.x + fwdX * 0.75,
        player.y + 1.15,
        player.z + fwdZ * 0.75,
        fwdX,
        0,
        fwdZ,
        13.5,
        pDmg,
        sessionId
      );
    }

    if (hitAny) phys.hitstopTimer = 0.075;
  }

  tryTriggerCoopSkill(sessionId, player, phys) {
    if (this.state.teamEnergy < 100 || player.downed) return false;

    const partners = [];
    this.state.players.forEach((other, oid) => {
      if (oid === sessionId || other.downed) return;
      const dist = Math.hypot(other.x - player.x, other.z - player.z);
      if (dist <= 8.5) partners.push({ id: oid, state: other });
    });

    if (this.state.players.size >= 2 && partners.length === 0) {
      this.broadcast("combat_event", {
        type: "coop_need_partner",
        x: player.x,
        y: player.y + 1.5,
        z: player.z,
      });
      return false;
    }

    this.state.teamEnergy = 0;
    phys.coopTimer = 0.65;
    phys.invulnTimer = 1.0;

    let sumX = player.x;
    let sumY = player.y;
    let sumZ = player.z;
    const participantIds = [sessionId];

    for (const part of partners) {
      sumX += part.state.x;
      sumY += part.state.y;
      sumZ += part.state.z;
      participantIds.push(part.id);
      const pPhys = this.bodies.get(part.id);
      if (pPhys) {
        pPhys.coopTimer = 0.65;
        pPhys.invulnTimer = 1.0;
      }
    }

    const cx = sumX / participantIds.length;
    const cy = sumY / participantIds.length;
    const cz = sumZ / participantIds.length;

    this.state.enemies.forEach((en, eid) => {
      const act = this.enemyActors.get(eid);
      if (!act || act.dying) return;
      const dx = en.x - cx;
      const dz = en.z - cz;
      const dist = Math.hypot(dx, dz);
      if (dist <= 8.0) {
        act.stunTimer = 1.5;
        this.applyDamageToEnemy(eid, 75, dx || 0.1, dz || 1, 7.0, sessionId, 3);
      }
    });

    this.broadcast("combat_event", {
      type: "coop_blast",
      x: cx,
      y: cy + 0.5,
      z: cz,
      participants: participantIds,
    });
    return true;
  }

  handlePlayerInteractPress(sessionId, player) {
    const pz = this.state.puzzle;

    // 1. Rotate Mirror 1 (West-center nave)
    const dM1 = Math.hypot(player.x - PUZZLE_POS.mirror1.x, player.z - PUZZLE_POS.mirror1.z);
    if (dM1 <= 2.3 && player.y < 2.0) {
      pz.mirror1Step = (pz.mirror1Step + 1) % 8;
      this.evaluateMirrorPuzzle();
      return;
    }

    // 2. Rotate Mirror 2 (East alcove)
    const dM2 = Math.hypot(player.x - PUZZLE_POS.mirror2.x, player.z - PUZZLE_POS.mirror2.z);
    if (dM2 <= 2.3 && player.y < 2.0) {
      pz.mirror2Step = (pz.mirror2Step + 1) % 8;
      this.evaluateMirrorPuzzle();
      return;
    }

    // 3. Open Keypad UI if near North Altar
    const dKey = Math.hypot(
      player.x - PUZZLE_POS.keypadAltar.x,
      player.z - PUZZLE_POS.keypadAltar.z
    );
    if (dKey <= 3.6 && player.y > 2.5) {
      const phys = this.bodies.get(sessionId);
      phys?.client?.send("open_keypad", {
        bridgeSolved: pz.bridgeSolved,
        keypadSolved: pz.keypadSolved,
      });
    }
  }

  evaluateMirrorPuzzle() {
    const pz = this.state.puzzle;
    const wasSolved = pz.mirrorSolved;
    pz.mirrorSolved =
      pz.eastGateOpen &&
      pz.mirror1Step === PUZZLE_POS.mirror1.targetStep &&
      pz.mirror2Step === PUZZLE_POS.mirror2.targetStep;

    if (pz.mirrorSolved && !wasSolved) {
      this.broadcast("combat_event", {
        type: "puzzle_solved",
        puzzle: "mirror",
        text: "Cermin memantulkan sinar ke Kristal Fokus!",
      });
    }
  }

  stepPuzzles(clampedDt) {
    const pz = this.state.puzzle;

    // --- PUZZLE 1: Heavy Block pushed ONLY by Ayah (Knight) ---
    if (!pz.blockSolved) {
      this.state.players.forEach((player, id) => {
        if (player.downed || player.y > 1.5) return;
        const phys = this.bodies.get(id);
        const inp = this.inputs.get(id);
        if (!phys || !inp) return;
        if (phys.pushNoticeCooldown > 0) {
          phys.pushNoticeCooldown = Math.max(0, phys.pushNoticeCooldown - clampedDt);
        }

        const dx = pz.blockX - player.x;
        const dz = pz.blockZ - player.z;
        const dist = Math.hypot(dx, dz);
        const hasMove = Math.hypot(inp.mx, inp.mz) > 0.15;

        const inBoxReach = Math.abs(dx) <= 1.75 && Math.abs(dz) <= 1.75;
        if (inBoxReach && hasMove) {
          const pushDot = (dx / (dist || 1)) * inp.mx + (dz / (dist || 1)) * inp.mz;
          if (pushDot > 0.3) {
            if (player.role !== "ayah") {
              if (phys.pushNoticeCooldown <= 0) {
                phys.pushNoticeCooldown = 2.5;
                phys.client?.send("puzzle_notice", {
                  text: "Balok batu terlalu berat! Hanya Ayah (Ksatria) yang kuat mendorongnya.",
                });
              }
            } else {
              let pushX = 0;
              let pushZ = 0;
              if (Math.abs(inp.mx) > Math.abs(inp.mz)) {
                pushX = Math.sign(inp.mx) * MOVE_CONFIG.pushSpeed * clampedDt;
              } else {
                pushZ = Math.sign(inp.mz) * MOVE_CONFIG.pushSpeed * clampedDt;
              }
              pz.blockX = Math.min(-6.8, Math.max(-10.2, pz.blockX + pushX));
              pz.blockZ = Math.min(6.5, Math.max(-2.2, pz.blockZ + pushZ));
              setKinematicPos(this.blockBody, pz.blockX, 1.05, pz.blockZ);
              phys.pushingTimer = 0.25;
              player.anim = "push";

              if (
                Math.hypot(
                  pz.blockX - PUZZLE_POS.blockPlate.x,
                  pz.blockZ - PUZZLE_POS.blockPlate.z
                ) <= 0.75
              ) {
                pz.blockX = PUZZLE_POS.blockPlate.x;
                pz.blockZ = PUZZLE_POS.blockPlate.z;
                setKinematicPos(this.blockBody, pz.blockX, 1.05, pz.blockZ);
                pz.blockSolved = true;
                this.broadcast("combat_event", {
                  type: "puzzle_solved",
                  puzzle: "block",
                  text: "Balok Raksasa mengaktifkan Pelat Gerbang!",
                });
              }
            }
          }
        }
      });
    }

    // --- PUZZLE 2: Hold Lever while Teammate Crosses into East Alcove ---
    let anyoneHoldingLever = false;
    this.state.players.forEach((player, id) => {
      if (player.downed || player.y > 1.8) return;
      const dLever = Math.hypot(
        player.x - PUZZLE_POS.lever.x,
        player.z - PUZZLE_POS.lever.z
      );
      if (dLever <= PUZZLE_POS.lever.radius) {
        anyoneHoldingLever = true;
      }

      // Check inner East Latch Plate (only reachable when teammate holds the lever!)
      if (!pz.leverLatched && (pz.leverHeld || pz.eastGateOpen)) {
        const dLatch = Math.hypot(
          player.x - PUZZLE_POS.eastLatchPlate.x,
          player.z - PUZZLE_POS.eastLatchPlate.z
        );
        if (dLatch <= PUZZLE_POS.eastLatchPlate.radius) {
          pz.leverLatched = true;
          this.broadcast("combat_event", {
            type: "puzzle_solved",
            puzzle: "lever",
            text: "Pengait Dalam terkunci! Anjungan Cermin Timur terbuka permanen!",
          });
        }
      }
    });

    pz.leverHeld = anyoneHoldingLever;
    const shouldEastOpen = pz.leverHeld || pz.leverLatched;
    if (shouldEastOpen !== pz.eastGateOpen) {
      pz.eastGateOpen = shouldEastOpen;
      const eg = PUZZLE_POS.eastGateCollider;
      setKinematicPos(this.eastGateBody, eg.cx, shouldEastOpen ? -4.5 : eg.cy, eg.cz);
      this.evaluateMirrorPuzzle();
    }

    // --- UNLOCK NORTH BALCONY GATE WHEN HALL PUZZLES (1 + 2 + 4) ARE SOLVED ---
    const shouldNorthOpen = pz.blockSolved && pz.leverLatched && pz.mirrorSolved;
    if (shouldNorthOpen && !pz.northGateOpen) {
      pz.northGateOpen = true;
      const ng = PUZZLE_POS.northGateCollider;
      setKinematicPos(this.northGateBody, ng.cx, -5.0, ng.cz);
      this.broadcast("combat_event", {
        type: "puzzle_solved",
        puzzle: "north_gate",
        text: "Gerbang Balkon Utara terbuka menuju Jurang Jembatan Bayang!",
      });
    }

    // --- PUZZLE 3: Shadow Bridge Safety Net & Twin North Altar Plates ---
    let leftPlate = false;
    let rightPlate = false;
    const footOffset = MOVE_CONFIG.capsuleHalfHeight + MOVE_CONFIG.capsuleRadius;

    this.state.players.forEach((player, id) => {
      // Gentle Chasm Fall Recovery (no death, teleport safely back to Balcony edge)
      if (player.z < -13.5 && player.y < 1.75) {
        const phys = this.bodies.get(id);
        player.x = 0;
        player.y = 4.15;
        player.z = -12.3;
        if (phys) {
          setKinematicPos(phys.body, 0, 4.15 + footOffset, -12.3);
          phys.vx = 0;
          phys.vy = 0;
          phys.vz = 0;
          phys.client?.send("puzzle_notice", {
            text: "Terpeleset ke kabut jurang! Minta Anak (Dunia Bayang) memandu jalurnya lewat Obrolan.",
          });
        }
      }

      if (!player.downed && player.y > 3.2) {
        if (
          Math.hypot(
            player.x - PUZZLE_POS.altarPlateLeft.x,
            player.z - PUZZLE_POS.altarPlateLeft.z
          ) <= PUZZLE_POS.altarPlateLeft.radius
        ) {
          leftPlate = true;
        }
        if (
          Math.hypot(
            player.x - PUZZLE_POS.altarPlateRight.x,
            player.z - PUZZLE_POS.altarPlateRight.z
          ) <= PUZZLE_POS.altarPlateRight.radius
        ) {
          rightPlate = true;
        }
      }
    });

    pz.altarLeftOccupied = leftPlate;
    pz.altarRightOccupied = rightPlate;
    if (leftPlate && rightPlate && !pz.bridgeSolved) {
      pz.bridgeSolved = true;
      this.broadcast("combat_event", {
        type: "puzzle_solved",
        puzzle: "bridge",
        text: "Pelat Kembar Seberang aktif! Altar Kunci Angka Dua Dunia terbuka!",
      });
    }
  }

  stepPlayers(clampedDt) {
    let livingCount = 0;
    let totalCount = 0;

    this.state.players.forEach((player, sessionId) => {
      totalCount++;
      const phys = this.bodies.get(sessionId);
      const inp = this.inputs.get(sessionId);
      if (!phys || !inp) return;

      if (phys.invulnTimer > 0) phys.invulnTimer = Math.max(0, phys.invulnTimer - clampedDt);
      if (phys.pushingTimer > 0) phys.pushingTimer = Math.max(0, phys.pushingTimer - clampedDt);

      if (phys.hitstopTimer > 0) {
        phys.hitstopTimer = Math.max(0, phys.hitstopTimer - clampedDt);
        return;
      }

      if (phys.comboWindowTimer > 0) {
        phys.comboWindowTimer = Math.max(0, phys.comboWindowTimer - clampedDt);
        if (phys.comboWindowTimer === 0 && phys.attackTimer <= 0) {
          phys.comboStep = 0;
          player.comboStep = 0;
        }
      }

      if (player.downed) {
        inp.attackQueued = false;
        inp.jumpQueued = false;
        inp.coopQueued = false;
        inp.interactQueued = false;
        phys.vx = approach(phys.vx, 0, MOVE_CONFIG.decel * clampedDt);
        phys.vz = approach(phys.vz, 0, MOVE_CONFIG.decel * clampedDt);
        phys.vy += MOVE_CONFIG.gravity * clampedDt;
        phys.controller.computeColliderMovement(
          phys.collider,
          {
            x: phys.vx * clampedDt,
            y: phys.vy * clampedDt,
            z: phys.vz * clampedDt,
          },
          undefined,
          (0x0002 << 16) | 0x0001
        );
        const corr = phys.controller.computedMovement();
        const cur = phys.body.translation();
        phys.body.setNextKinematicTranslation({
          x: cur.x + corr.x,
          y: cur.y + corr.y,
          z: cur.z + corr.z,
        });
        const footOffset = MOVE_CONFIG.capsuleHalfHeight + MOVE_CONFIG.capsuleRadius;
        player.x = cur.x + corr.x;
        player.y = cur.y + corr.y - footOffset;
        player.z = cur.z + corr.z;
        player.speed = 0;
        player.anim = "downed";
        return;
      }

      livingCount++;

      if (phys.standupTimer > 0) phys.standupTimer = Math.max(0, phys.standupTimer - clampedDt);
      if (phys.hitTimer > 0) phys.hitTimer = Math.max(0, phys.hitTimer - clampedDt);
      if (phys.coopTimer > 0) phys.coopTimer = Math.max(0, phys.coopTimer - clampedDt);

      if (inp.interactQueued) {
        inp.interactQueued = false;
        this.handlePlayerInteractPress(sessionId, player);
      }

      if (inp.coopQueued) {
        inp.coopQueued = false;
        this.tryTriggerCoopSkill(sessionId, player, phys);
      }

      if (inp.attackQueued && phys.standupTimer <= 0 && phys.coopTimer <= 0) {
        inp.attackQueued = false;
        if (phys.attackTimer <= 0) {
          phys.comboStep = phys.comboWindowTimer > 0 ? (phys.comboStep % 3) + 1 : 1;
          player.comboStep = phys.comboStep;
          phys.attackTimer = phys.comboStep === 3 ? 0.52 : 0.42;
          phys.attackWindupTimer = 0.12;
          phys.attackStruck = false;
          phys.comboWindowTimer = 0.95;
        } else if (phys.comboStep < 3) {
          phys.queuedNextCombo = true;
        }
      } else {
        inp.attackQueued = false;
      }

      if (phys.attackTimer > 0) {
        phys.attackTimer = Math.max(0, phys.attackTimer - clampedDt);
        if (!phys.attackStruck) {
          phys.attackWindupTimer -= clampedDt;
          if (phys.attackWindupTimer <= 0) {
            phys.attackStruck = true;
            this.performPlayerStrike(sessionId, player, phys);
          }
        }
        if (phys.attackTimer === 0 && phys.queuedNextCombo) {
          phys.queuedNextCombo = false;
          phys.comboStep = Math.min(3, phys.comboStep + 1);
          player.comboStep = phys.comboStep;
          phys.attackTimer = phys.comboStep === 3 ? 0.52 : 0.42;
          phys.attackWindupTimer = 0.12;
          phys.attackStruck = false;
          phys.comboWindowTimer = 0.95;
        }
      }

      const busyFactor =
        phys.standupTimer > 0 || phys.coopTimer > 0
          ? 0.15
          : phys.attackTimer > 0
          ? 0.45
          : phys.pushingTimer > 0
          ? 0.78
          : 1.0;
      const maxSpd = (inp.run ? MOVE_CONFIG.runSpeed : MOVE_CONFIG.walkSpeed) * busyFactor;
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

      if (phys.attackTimer > 0.24 && !hasInput) {
        phys.vx = Math.sin(player.yaw) * 2.1;
        phys.vz = Math.cos(player.yaw) * 2.1;
      }

      if (inp.jumpQueued && phys.wasGrounded && phys.attackTimer <= 0 && phys.standupTimer <= 0) {
        phys.vy = MOVE_CONFIG.jumpVelocity;
        phys.jumpStartTimer = 0.2;
        phys.wasGrounded = false;
      }
      inp.jumpQueued = false;

      phys.vy += MOVE_CONFIG.gravity * clampedDt;
      if (phys.vy < -28) phys.vy = -28;

      phys.controller.computeColliderMovement(
        phys.collider,
        {
          x: phys.vx * clampedDt,
          y: phys.vy * clampedDt,
          z: phys.vz * clampedDt,
        },
        undefined,
        (0x0002 << 16) | 0x0001
      );
      const corrected = phys.controller.computedMovement();
      const grounded = phys.controller.computedGrounded();

      const cur = phys.body.translation();
      const nextX = cur.x + corrected.x;
      const nextY = cur.y + corrected.y;
      const nextZ = cur.z + corrected.z;
      phys.body.setNextKinematicTranslation({ x: nextX, y: nextY, z: nextZ });

      if (grounded && !phys.wasGrounded && phys.vy < -2.5) {
        phys.landTimer = 0.22;
      }
      if (grounded && phys.vy < 0) phys.vy = -0.5;
      if (phys.landTimer > 0) phys.landTimer = Math.max(0, phys.landTimer - clampedDt);
      if (phys.jumpStartTimer > 0) phys.jumpStartTimer = Math.max(0, phys.jumpStartTimer - clampedDt);

      const actualVx = corrected.x / clampedDt;
      const actualVz = corrected.z / clampedDt;
      const horizSpeed = Math.hypot(actualVx, actualVz);

      if (hasInput && phys.attackTimer <= 0) {
        const targetYaw = Math.atan2(inp.mx, inp.mz);
        const diff = normalizeAngle(targetYaw - player.yaw);
        const maxTurn = MOVE_CONFIG.turnSpeed * clampedDt;
        player.yaw =
          Math.abs(diff) <= maxTurn
            ? targetYaw
            : normalizeAngle(player.yaw + Math.sign(diff) * maxTurn);
      }

      let anim = "idle";
      if (phys.standupTimer > 0) {
        anim = "standup";
      } else if (phys.coopTimer > 0) {
        anim = "coop_cast";
      } else if (phys.hitTimer > 0) {
        anim = "hit";
      } else if (phys.attackTimer > 0) {
        anim = `attack${phys.comboStep || 1}`;
      } else if (phys.pushingTimer > 0) {
        anim = "push";
      } else if (!grounded) {
        anim = phys.jumpStartTimer > 0 ? "jump_start" : "jump_idle";
      } else if (phys.landTimer > 0 && horizSpeed < 1.2) {
        anim = "jump_land";
      } else if (horizSpeed > 5.2) {
        anim = "run";
      } else if (horizSpeed > 0.35) {
        anim = "walk";
      }

      phys.wasGrounded = grounded;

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

    // Teammate Revive
    this.state.players.forEach((downedPlayer, downedId) => {
      if (!downedPlayer.downed) return;
      let beingHelped = false;

      this.state.players.forEach((helper, helperId) => {
        if (helperId === downedId || helper.downed) return;
        const hInp = this.inputs.get(helperId);
        const dist = Math.hypot(helper.x - downedPlayer.x, helper.z - downedPlayer.z);
        if (dist <= 2.8 && (hInp?.revive || (dist <= 1.75 && helper.speed < 0.6))) {
          beingHelped = true;
        }
      });

      if (beingHelped) {
        downedPlayer.reviveProgress = Math.min(1, downedPlayer.reviveProgress + clampedDt / 1.5);
        if (downedPlayer.reviveProgress >= 1) {
          downedPlayer.downed = false;
          downedPlayer.reviveProgress = 0;
          downedPlayer.hp = Math.round(downedPlayer.maxHp * 0.65);
          downedPlayer.anim = "standup";
          const dPhys = this.bodies.get(downedId);
          if (dPhys) {
            dPhys.standupTimer = 0.85;
            dPhys.invulnTimer = 2.0;
          }
          this.broadcast("combat_event", {
            type: "player_revived",
            targetId: downedId,
            name: downedPlayer.name,
            x: downedPlayer.x,
            y: downedPlayer.y,
            z: downedPlayer.z,
          });
        }
      } else {
        downedPlayer.reviveProgress = Math.max(0, downedPlayer.reviveProgress - clampedDt * 0.35);
      }
    });

    if (totalCount > 0 && livingCount === 0) {
      this.allDownTimer += clampedDt;
      if (this.allDownTimer >= 2.6) {
        this.allDownTimer = 0;
        this.resetPartyAndWave(this.state.wave || 1);
      }
    } else {
      this.allDownTimer = 0;
    }
  }

  stepEnemies(clampedDt) {
    const toRemove = [];

    this.enemyActors.forEach((actor, id) => {
      const st = this.state.enemies.get(id);
      if (!st) return;

      if (actor.dying) {
        actor.deathTimer -= clampedDt;
        st.anim = "death";
        if (actor.deathTimer <= 0) {
          this.broadcast("combat_event", {
            type: "smoke",
            x: st.x,
            y: st.y + 0.9,
            z: st.z,
            kind: st.kind,
          });
          toRemove.push(id);
        }
        return;
      }

      if (actor.hitstopTimer > 0) {
        actor.hitstopTimer = Math.max(0, actor.hitstopTimer - clampedDt);
        return;
      }
      if (actor.spawnTimer > 0) {
        actor.spawnTimer = Math.max(0, actor.spawnTimer - clampedDt);
        st.anim = "spawn";
        return;
      }

      if (actor.stunTimer > 0) actor.stunTimer = Math.max(0, actor.stunTimer - clampedDt);
      if (actor.hitTimer > 0) actor.hitTimer = Math.max(0, actor.hitTimer - clampedDt);
      if (actor.cooldownTimer > 0) actor.cooldownTimer = Math.max(0, actor.cooldownTimer - clampedDt);

      actor.knockVx = approach(actor.knockVx, 0, 18 * clampedDt);
      actor.knockVz = approach(actor.knockVz, 0, 18 * clampedDt);

      let target = null;
      let targetId = null;
      let bestDist = Infinity;
      this.state.players.forEach((p, pid) => {
        if (p.downed || p.z < -14.2) return; // Enemies stay inside the main hall
        const d = Math.hypot(p.x - st.x, p.z - st.z);
        if (d < bestDist) {
          bestDist = d;
          target = p;
          targetId = pid;
        }
      });

      let moveVx = 0;
      let moveVz = 0;
      const spec = actor.spec;

      if (target && actor.stunTimer <= 0 && actor.hitTimer <= 0) {
        const dx = target.x - st.x;
        const dz = target.z - st.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        const dirX = dx / dist;
        const dirZ = dz / dist;

        const desiredYaw = Math.atan2(dirX, dirZ);
        const yDiff = normalizeAngle(desiredYaw - st.yaw);
        const maxTurn = 7.5 * clampedDt;
        st.yaw =
          Math.abs(yDiff) <= maxTurn
            ? desiredYaw
            : normalizeAngle(st.yaw + Math.sign(yDiff) * maxTurn);

        if (actor.attackTimer > 0) {
          actor.attackTimer = Math.max(0, actor.attackTimer - clampedDt);
          if (!actor.attackStruck && actor.attackTimer <= spec.duration - spec.windup) {
            actor.attackStruck = true;
            if (spec.ranged) {
              this.spawnProjectile(
                "shadow_orb",
                st.x + Math.sin(st.yaw) * 0.7,
                st.y + 1.25,
                st.z + Math.cos(st.yaw) * 0.7,
                target.x - st.x,
                target.y + 0.9 - (st.y + 1.25),
                target.z - st.z,
                6.4,
                spec.damage,
                null
              );
            } else if (targetId) {
              const curDist = Math.hypot(target.x - st.x, target.z - st.z);
              if (curDist <= spec.attackRange + 0.55 && Math.abs(target.y - st.y) < 1.8) {
                this.applyDamageToPlayer(targetId, spec.damage);
              }
            }
          }
        } else if (spec.ranged) {
          if (dist > spec.preferredMax) {
            moveVx = dirX * spec.speed;
            moveVz = dirZ * spec.speed;
          } else if (dist < spec.preferredMin - 0.6) {
            moveVx = -dirX * (spec.speed * 0.75);
            moveVz = -dirZ * (spec.speed * 0.75);
          } else if (actor.cooldownTimer <= 0 && dist <= spec.attackRange) {
            actor.attackTimer = spec.duration;
            actor.attackStruck = false;
            actor.cooldownTimer = spec.cooldown;
          }
        } else {
          let goalX = target.x;
          let goalZ = target.z;
          if (Math.abs(target.y - st.y) > 1.8) {
            goalX = 0;
            goalZ = st.y < 2.0 ? -1.8 : -6.2;
          }
          const gDx = goalX - st.x;
          const gDz = goalZ - st.z;
          const gDist = Math.hypot(gDx, gDz) || 0.001;

          if (dist <= spec.attackRange && Math.abs(target.y - st.y) < 1.6) {
            if (actor.cooldownTimer <= 0) {
              actor.attackTimer = spec.duration;
              actor.attackStruck = false;
              actor.cooldownTimer = spec.cooldown;
            }
          } else {
            moveVx = (gDx / gDist) * spec.speed;
            moveVz = (gDz / gDist) * spec.speed;
          }
        }
      }

      actor.vy += MOVE_CONFIG.gravity * clampedDt;
      if (actor.vy < -25) actor.vy = -25;

      actor.controller.computeColliderMovement(
        actor.collider,
        {
          x: (moveVx + actor.knockVx) * clampedDt,
          y: actor.vy * clampedDt,
          z: (moveVz + actor.knockVz) * clampedDt,
        },
        undefined,
        (0x0004 << 16) | 0x0005
      );
      const corr = actor.controller.computedMovement();
      const grounded = actor.controller.computedGrounded();
      if (grounded && actor.vy < 0) actor.vy = -0.5;

      const cur = actor.body.translation();
      const nx = Math.min(HALL_BOUNDS.maxX, Math.max(HALL_BOUNDS.minX, cur.x + corr.x));
      const ny = cur.y + corr.y;
      const nz = Math.min(HALL_BOUNDS.maxZ, Math.max(-13.2, cur.z + corr.z));
      actor.body.setNextKinematicTranslation({ x: nx, y: ny, z: nz });

      const footOffset = MOVE_CONFIG.capsuleHalfHeight + MOVE_CONFIG.capsuleRadius;
      st.x = nx;
      st.y = ny - footOffset;
      st.z = nz;

      const spd = Math.hypot(moveVx, moveVz);
      if (actor.hitTimer > 0 || actor.stunTimer > 0) {
        st.anim = "hit";
      } else if (actor.attackTimer > 0) {
        st.anim = "attack";
      } else if (spd > 2.8) {
        st.anim = "run";
      } else if (spd > 0.25) {
        st.anim = "walk";
      } else {
        st.anim = "idle";
      }
    });

    for (const id of toRemove) {
      const act = this.enemyActors.get(id);
      if (act) {
        this.world.removeCharacterController(act.controller);
        this.world.removeRigidBody(act.body);
        this.enemyActors.delete(id);
      }
      this.state.enemies.delete(id);
    }
  }

  stepProjectiles(clampedDt) {
    const expired = [];

    this.projActors.forEach((proj, id) => {
      const st = this.state.projectiles.get(id);
      if (!st) {
        expired.push(id);
        return;
      }

      proj.ttl -= clampedDt;
      st.x += proj.vx * clampedDt;
      st.y += proj.vy * clampedDt;
      st.z += proj.vz * clampedDt;

      if (
        proj.ttl <= 0 ||
        st.x < HALL_BOUNDS.minX - 1 ||
        st.x > HALL_BOUNDS.maxX + 1 ||
        st.z < HALL_BOUNDS.minZ - 1 ||
        st.z > HALL_BOUNDS.maxZ + 1 ||
        st.y < -0.2
      ) {
        expired.push(id);
        return;
      }

      if (proj.fromPlayerId) {
        for (const [eid, en] of this.state.enemies.entries()) {
          const act = this.enemyActors.get(eid);
          if (!act || act.dying) continue;
          const dist = Math.hypot(en.x - st.x, en.z - st.z);
          if (dist <= 0.95 && Math.abs(en.y + 1.0 - st.y) <= 1.35) {
            this.applyDamageToEnemy(eid, proj.damage, proj.vx, proj.vz, 2.5, proj.fromPlayerId, 2);
            expired.push(id);
            break;
          }
        }
      } else {
        for (const [pid, pl] of this.state.players.entries()) {
          if (pl.downed) continue;
          const dist = Math.hypot(pl.x - st.x, pl.z - st.z);
          if (dist <= 0.85 && Math.abs(pl.y + 1.0 - st.y) <= 1.25) {
            this.applyDamageToPlayer(pid, proj.damage);
            expired.push(id);
            break;
          }
        }
      }
    });

    for (const id of expired) {
      this.projActors.delete(id);
      this.state.projectiles.delete(id);
    }
  }

  stepSimulation(dt) {
    const clampedDt = Math.min(Math.max(dt, 0.001), 0.05);
    this.stepPlayers(clampedDt);
    this.stepPuzzles(clampedDt);
    this.stepEnemies(clampedDt);
    this.stepProjectiles(clampedDt);
    this.world.step();
  }

  onDispose() {
    if (this.world) {
      this.world.free();
      this.world = null;
    }
  }
}
