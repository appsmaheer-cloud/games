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
import { store, verifyToken } from "../data/Store.js";
import {
  RUNE_FACES,
  TARGET_BLOCK_FACE,
  ANCIENT_INSCRIPTIONS,
  tryFlipRuneBlock,
} from "./systems/PuzzleBlockFlipSystem.js";
import {
  handleTacticalCommand,
  stepTacticalBattleSystem,
} from "./systems/TacticalBattleSystem.js";
import {
  startMiniGame,
  stopMiniGame,
  stepMiniGame,
} from "./systems/MiniGameSystem.js";
import {
  CORE_ROLES,
  HERO_ROSTER,
  APPEARANCES,
  ARMOR_SETS,
  CONSUMABLE_ITEMS,
  COSMETIC_CLOAKS,
  ACHIEVEMENTS,
  MAX_UPGRADE_LEVEL,
  normalizeRole,
  getHeroSpec,
  getAppearanceSpec,
  getWeaponSpec,
  getArmorSpec,
  getItemSpec,
  getLevelInfoFromXp,
  getUpgradeCost,
  getWeaponUpgradeMult,
  getArmorUpgradeHpBonus,
  getSkillTreeForRole,
  computeSkillBonuses,
} from "../../public/shared/EquipmentCatalog.js";

const { Room } = colyseus;

const liveRooms = new Map();

export function getLiveRoomsSnapshot() {
  const list = [];
  liveRooms.forEach((room) => {
    const players = [];
    room.state.players.forEach((p) => {
      players.push({ name: p.name, role: p.role, level: p.level || 1, hp: p.hp, maxHp: p.maxHp });
    });
    list.push({
      roomId: room.roomId,
      roomCode: room.state.roomCode,
      chapter: room.state.puzzle.chapter || 1,
      playerCount: players.length,
      maxClients: room.maxClients,
      players,
      createdAt: room.createdAtIso,
    });
  });
  return list;
}

export async function closeLiveRoomById(roomId) {
  const room = liveRooms.get(roomId);
  if (!room) return false;
  room.broadcast("room_closed_by_admin", {
    text: "Room ini ditutup oleh Admin.",
  });
  await room.disconnect();
  return true;
}

let rapierReadyPromise = null;
function ensureRapier() {
  if (!rapierReadyPromise) {
    rapierReadyPromise = RAPIER.init();
  }
  return rapierReadyPromise;
}

const VALID_ROLES = CORE_ROLES;
const ITEM_ORDER = Object.keys(CONSUMABLE_ITEMS);
const DEFAULT_NAMES = Object.fromEntries(
  Object.entries(HERO_ROSTER).map(([k, v]) => [k, v.label])
);

// Langkah 4 (TARUNG) Balanced Stats:
// - Regular enemies take ~6-8 hits (112..136 HP vs ~16-22 player combo damage)
// - Players survive ~12 enemy hits (120..140 HP vs 10-11 enemy damage)
// - Max 6 simultaneous active enemies on screen for smooth 30 FPS on mobile!
const MAX_ACTIVE_ENEMIES = 6;

const ENEMY_TYPES = {
  minion: {
    name: "Pengintai",
    maxHp: 112,
    speed: 3.35,
    attackRange: 1.75,
    windup: 0.38,
    duration: 0.74,
    cooldown: 1.35,
    damage: 10,
  },
  warrior: {
    name: "Penjaga",
    maxHp: 136,
    speed: 2.45,
    attackRange: 2.05,
    windup: 0.52,
    duration: 0.94,
    cooldown: 1.75,
    damage: 12,
  },
  mage: {
    name: "Perapal",
    maxHp: 118,
    speed: 2.5,
    preferredMin: 5.2,
    preferredMax: 7.8,
    attackRange: 9.5,
    windup: 0.52,
    duration: 0.9,
    cooldown: 2.35,
    damage: 10,
    ranged: true,
  },
  boss: {
    name: "Panglima Kabut Kuno",
    maxHp: 480,
    speed: 2.75,
    attackRange: 2.85,
    windup: 0.5,
    duration: 0.96,
    cooldown: 1.6,
    damage: 14,
    isBoss: true,
  },
};

// Nimble, light, responsive character physics ("jangan terlalu berat / kaku")
const MOVE_CONFIG = {
  walkSpeed: 5.7, // Agile brisk default jog!
  runSpeed: 8.6, // Fast sprint!
  pushSpeed: 3.6, // Smooth responsive push & pull!
  accel: 52.0,
  decel: 44.0,
  airAccel: 22.0,
  turnSpeed: 16.5,
  gravity: -25.0,
  jumpVelocity: 10.3,
  capsuleHalfHeight: 0.52,
  capsuleRadius: 0.38,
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
    this.maxClients = 4;
    const roomCode =
      String(options?.roomCode || "KUIL01")
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, "")
        .slice(0, 12) || "KUIL01";

    this.setMetadata({ roomCode });
    this.setState(new TempleState());
    this.state.roomCode = roomCode;
    this.createdAtIso = new Date().toISOString();
    this.familyAchievements = new Set(["ach_first_step"]);
    this.familyCosmetics = new Set(["aura_default"]);
    this.weaponUpgrades = {};
    this.armorUpgrades = {};
    this.unlockedSkillsByRole = { ayah: [], ibu: [], anak: [], kakak: [] };
    this.activeFamilyCode = null;
    this.activeSlotId = ["1", "2", "3"].includes(String(options?.slotId)) ? Number(options.slotId) : 1;
    if (options?.familyToken) {
      const famTok = verifyToken(String(options.familyToken));
      if (famTok?.kind === "family" && famTok.familyCode) {
        this.activeFamilyCode = famTok.familyCode;
      }
    }
    liveRooms.set(this.roomId, this);

    this.state.puzzle.lightDigit = 4;
    this.shadowDigitSecret = 7;
    this.state.puzzle.crystalDigit = 2;
    this.hallWaveSpawned = false;
    this.sanctuaryWaveSpawned = false;
    this.bossSpawned = false;
    this.bossEnemyId = null;
    this.activeQuiz = null; // { questionId, readerId, answererId }
    this.usedQuestionIds = new Set();
    this.isEphemeralTestRoom = /^(UJI|TARUNG|EMPATZONA|DIAG|AUDIT|FOTO|SEAL|BOS)/.test(roomCode);
    // Hanya pemain manusia yang daftar/login yang masuk room (AI mati secara default!)
    this.autoCompanionsEnabled = Boolean(options?.enableBots === true);

    await ensureRapier();
    this.world = new RAPIER.World({ x: 0.0, y: MOVE_CONFIG.gravity, z: 0.0 });
    this.bodies = new Map();
    this.inputs = new Map();
    this.enemyActors = new Map();
    this.projActors = new Map();
    this.enemySeq = 0;
    this.projSeq = 0;
    this.allDownTimer = 0;
    this.waveQueue = []; // Queued enemies for Wave 4-6-8 & Boss Brawl (enforces max 6 active!)
    this.bossMinionReinforceTimer = 0;

    this.buildStaticWorld();
    this.buildDynamicPuzzleBodies();
    this.restoreSavedProgressIfAny(options?.freshStart, options?.startChapter);
    if (!this.state.puzzle.courtyardGateOpen) {
      this.spawnZoneEnemies("courtyard");
    } else if (!this.state.puzzle.bridgeSolved) {
      this.spawnZoneEnemies("hall");
    } else if (!this.state.puzzle.bossDoorOpen) {
      this.spawnZoneEnemies("sanctuary");
    }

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
      inp.grab = Boolean(data.grab); // Hold G / Aksi to PULL block or drum!
      inp.block = Boolean(data.block); // Hold K / Right-Click / TANGKIS to guard!
      if (data.jump) inp.jumpQueued = true;
      if (data.attack) inp.attackQueued = true;
      if (data.coop) inp.coopQueued = true;
      if (data.interact) inp.interactQueued = true;
    });

    // Dedicated 0ms instant attack packet so pressing J / Click / Mobile PUKUL never waits for movement tick!
    this.onMessage("attack_now", (client, data) => {
      const inp = this.inputs.get(client.sessionId);
      if (!inp) return;
      inp.attackQueued = true;
      if (typeof data?.yaw === "number" && !Number.isNaN(data.yaw)) {
        const p = this.state.players.get(client.sessionId);
        if (p && !p.downed) p.yaw = data.yaw;
      }
    });

    this.onMessage("toggle_shadow", (client) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || player.downed) return;
      const hero = getHeroSpec(player.role);
      if (!hero.canShadow) {
        client.send("puzzle_notice", {
          text: "Hanya Anak (Penyihir) & Bunda (Healer) yang bisa masuk Dunia Bayang.",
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

    // Dedicated Healer Skill ([H] / Tombol SEMBUH): Lingkaran Penyembuh Keluarga!
    this.onMessage("cast_heal", (client) => {
      this.tryTriggerHealSkill(client.sessionId);
    });

    // Live Equipment & Item Swapping (Weapon, Armor, Appearance, Active Consumable)
    this.onMessage("change_loadout", (client, data) => {
      const p = this.state.players.get(client.sessionId);
      if (p && data) {
        if (typeof data.headAccId === "string") p.headAccId = data.headAccId.slice(0, 32);
        if (typeof data.backAccId === "string") p.backAccId = data.backAccId.slice(0, 32);
      }
      this.applyPlayerLoadout(client.sessionId, data || {});
    });

    this.onMessage("change_appearance", (client, data) => {
      this.applyPlayerLoadout(client.sessionId, { appearanceId: data?.appearanceId });
    });

    // Langkah 5 (KOLEKSI): Server-authoritative Skill Tree, Weapon/Armor Upgrade & Non-Stat Cosmetics
    this.onMessage("unlock_skill", (client, data) => {
      this.handleUnlockSkill(client.sessionId, data?.skillId);
    });

    this.onMessage("upgrade_weapon", (client, data) => {
      this.handleUpgradeGear(client.sessionId, "weapon", data?.weaponId);
    });

    this.onMessage("upgrade_armor", (client, data) => {
      this.handleUpgradeGear(client.sessionId, "armor", data?.armorId);
    });

    this.onMessage("equip_cosmetic", (client, data) => {
      this.handleEquipCosmetic(client.sessionId, data?.cosmeticAuraId);
    });

    // Langkah 6 (SIMPAN): Prasasti Cahaya (Save Shrine + Backup + Full Collections)
    this.onMessage("save_shrine", (client) => {
      this.handleSaveShrine(client.sessionId);
    });

    // Langkah 7 (KASTIL TUA): Petunjuk 3 Tingkat & Api Unggun Ajakan Berterima Kasih
    this.onMessage("request_hint", (client, data) => {
      this.handleRequestHint(client.sessionId, data?.tier);
    });

    this.onMessage("campfire_gratitude", (client, data) => {
      this.handleCampfireGratitude(client.sessionId, data?.message);
    });

    // Legacy of Kain 90° Rune Block Flip & Illustrated Ancient Inscription Reader
    this.onMessage("flip_block", (client) => {
      tryFlipRuneBlock(this, client.sessionId, PUZZLE_POS, setKinematicPos);
    });

    this.onMessage("tactical_command", (client, data) => {
      handleTacticalCommand(this, client, data || {});
    });

    this.onMessage("start_minigame", (_client, data) => {
      startMiniGame(this, data?.gameId || "star_dash");
    });

    this.onMessage("stop_minigame", () => {
      stopMiniGame(this, false);
    });

    this.onMessage("read_inscription", (client, data) => {
      const ch = Math.max(1, Math.min(5, Number(data?.chapter || this.state.puzzle.chapter || 1)));
      const entry = ANCIENT_INSCRIPTIONS[ch] || ANCIENT_INSCRIPTIONS[1];
      client.send("open_inscription", entry);
    });

    this.onMessage("cycle_item", (client) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      const curIdx = Math.max(0, ITEM_ORDER.indexOf(player.activeItemId));
      const nextId = ITEM_ORDER[(curIdx + 1) % ITEM_ORDER.length];
      this.applyPlayerLoadout(client.sessionId, { activeItemId: nextId });
    });

    this.onMessage("use_item", (client) => {
      this.tryUseActiveItem(client.sessionId);
    });

    this.onMessage("chat", (client, data) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      const text = String(data?.text || "").trim().slice(0, 90);
      if (!text) return;
      this.broadcast("chat_msg", {
        senderId: client.sessionId,
        name: player.name,
        role: player.role,
        text,
      });
    });

    this.onMessage("submit_code", (client, data) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || player.downed) return;
      const pz = this.state.puzzle;
      if (!pz.bridgeSolved) {
        client.send("puzzle_notice", {
          text: "Injak 2 Pelat Kembar bersama teman di Pelataran Utara dulu.",
        });
        return;
      }
      const dist = Math.hypot(
        player.x - PUZZLE_POS.keypadAltar.x,
        player.z - PUZZLE_POS.keypadAltar.z
      );
      if (dist > 4.8) {
        client.send("puzzle_notice", {
          text: "Dekati Gerbang Segel Utara terlebih dahulu.",
        });
        return;
      }
      const code = String(data?.code || "").replace(/\D/g, "").slice(0, 3);
      pz.lastAttempt = code;
      const expected = `${pz.lightDigit}${this.shadowDigitSecret}${pz.crystalDigit}`;
      if (code === expected) {
        pz.keypadSolved = true;
        this.persistProgressAndReward(45);
        this.broadcast("combat_event", {
          type: "all_puzzles_solved",
          code,
          solver: player.name,
        });
        // Automatically open Seal Quiz after 1.5s!
        setTimeout(() => this.startOrSendSealQuiz(client.sessionId), 1500);
      } else {
        client.send("puzzle_notice", {
          text: `Kode ${code || "---"} belum tepat. Gabungkan Angka Cahaya, Bayang, dan Kristal.`,
        });
      }
    });

    this.onMessage("reset_puzzle", () => {
      this.resetPuzzleProgress();
      this.broadcast("puzzle_notice", {
        text: "Posisi balok, drum & teka-teki aktif direset.",
      });
    });

    this.onMessage("reset_wave", () => {
      this.spawnActiveZoneWave();
    });

    // Langkah 4: Start 4-6-8 Wave Gauntlet -> Duel Keroyokan Bos & Anak Buah!
    this.onMessage("start_gauntlet", (_client, data) => {
      const startWave = Number(data?.wave) || 1;
      const zone = data?.zone || "courtyard";
      this.startCombatWave(startWave, zone);
    });

    // Checkpoint Fast-Travel from Full World Map (only to already unlocked zones!)
    this.onMessage("fast_travel", (client, data) => {
      const p = this.state.players.get(client.sessionId);
      const phys = this.bodies.get(client.sessionId);
      if (!p || !phys || p.downed) return;
      const pz = this.state.puzzle;
      const zone = Number(data?.zone) || 1;
      const targets = {
        1: { ok: true, x: 0, y: 0.15, z: 22.5, label: "Zona 1: Halaman Gerbang" },
        2: { ok: pz.courtyardGateOpen, x: 0, y: 0.15, z: 6.5, label: "Zona 2: Aula Pilar" },
        3: { ok: pz.northGateOpen, x: 0, y: 4.15, z: -12.2, label: "Zona 3: Tepi Jurang Bayang" },
        4: { ok: pz.bridgeSolved, x: 0, y: 4.15, z: -28.0, label: "Zona 4: Pelataran Segel" },
        5: { ok: pz.keypadSolved, x: 0, y: 4.15, z: -37.2, label: "Zona 5: Gerbang Ilmu Bos" },
        6: { ok: pz.bossDoorOpen, x: 0, y: 4.15, z: -43.0, label: "Zona 6: Singgasana Bos" },
      };
      const dest = targets[zone];
      if (!dest || !dest.ok) {
        client.send("puzzle_notice", { text: "Zona tersebut masih tersegel! Selesaikan misi sebelumnya." });
        return;
      }
      const footOffset = MOVE_CONFIG.capsuleHalfHeight + MOVE_CONFIG.capsuleRadius;
      setKinematicPos(phys.body, dest.x, dest.y + footOffset, dest.z);
      phys.vx = 0;
      phys.vy = 0;
      phys.vz = 0;
      p.x = dest.x;
      p.y = dest.y;
      p.z = dest.z;
      client.send("puzzle_notice", { text: `Berpindah ke ${dest.label}` });
    });

    // Tahap 4: Co-op Educational Boss Door Seal ("Satu membaca, yang lain menjawab")
    this.onMessage("open_seal_quiz", (client) => {
      this.startOrSendSealQuiz(client.sessionId);
    });

    this.onMessage("answer_seal_quiz", (client, data) => {
      this.handleSealQuizAnswer(client, Number(data?.choiceIndex));
    });

    this.onMessage("debug_combat", (client, data) => {
      if (!data || typeof data !== "object") return;
      if (data.action === "force_down") {
        const targetId = data.targetId || client.sessionId;
        const tPhys = this.bodies.get(targetId);
        if (tPhys) tPhys.invulnTimer = 0;
        this.applyDamageToPlayer(targetId, 999);
      } else if (data.action === "fill_energy") {
        this.state.teamEnergy = 100;
      } else if (data.action === "spawn_wave") {
        this.spawnZoneEnemies(data.zone || "hall");
      } else if (data.action === "clear_enemies") {
        this.clearEnemiesAndProjectiles();
      } else if (data.action === "open_courtyard") {
        this.state.puzzle.blockSolved = true;
        this.state.puzzle.drumSolved = true;
        this.state.puzzle.courtyardGateOpen = true;
        setKinematicPos(this.courtyardGateBody, 0, -5.0, PUZZLE_POS.courtyardGateCollider.cz);
      } else if (data.action === "open_boss_door") {
        const pz = this.state.puzzle;
        pz.blockSolved = true;
        pz.drumSolved = true;
        pz.courtyardGateOpen = true;
        pz.leverLatched = true;
        pz.eastGateOpen = true;
        pz.mirrorSolved = true;
        pz.northGateOpen = true;
        pz.bridgeSolved = true;
        pz.keypadSolved = true;
        pz.sealSolvedCount = pz.sealRequired;
        pz.bossDoorOpen = true;
        pz.chapter = 6;
        setKinematicPos(this.courtyardGateBody, 0, -5.0, PUZZLE_POS.courtyardGateCollider.cz);
        setKinematicPos(this.eastGateBody, PUZZLE_POS.eastGateCollider.cx, -4.5, PUZZLE_POS.eastGateCollider.cz);
        setKinematicPos(this.northGateBody, 0, -5.0, PUZZLE_POS.northGateCollider.cz);
        setKinematicPos(this.bossGateBody, 0, -5.0, PUZZLE_POS.bossGateCollider.cz);
      } else if (data.action === "damage_boss") {
        if (this.bossEnemyId) {
          this.applyDamageToEnemy(this.bossEnemyId, Number(data.dmg) || 120, 0, -1, 2.0, client.sessionId, 3);
        }
      } else if (data.action === "start_wave") {
        this.startCombatWave(Number(data.wave) || 1, data.zone || "courtyard");
      } else if (data.action === "clear_wave_enemies") {
        // Defeat all active enemies cleanly to advance wave during tests
        Array.from(this.enemyActors.keys()).forEach((eid) => {
          const st = this.state.enemies.get(eid);
          if (st) this.applyDamageToEnemy(eid, st.hp + 50, 0, -1, 1.0, client.sessionId, 3);
        });
      } else if (data.action === "damage_player_test") {
        const targetId = data.targetId || client.sessionId;
        const tPhys = this.bodies.get(targetId);
        if (tPhys) tPhys.invulnTimer = 0;
        this.applyDamageToPlayer(targetId, Number(data.dmg) || 10);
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

    this.setPatchRate(33); // 30 Hz crisp state sync!
    this.setSimulationInterval((dtMs) => this.stepSimulation(dtMs / 1000), 1000 / 60);
  }

  restoreSavedProgressIfAny(freshStart = false, startChapter = null) {
    let saved = null;
    if (this.activeFamilyCode) {
      let slot = freshStart
        ? store.startNewFamilySlot(this.activeFamilyCode, this.activeSlotId, startChapter || 1)
        : store.getFamilySlot(this.activeFamilyCode, this.activeSlotId);
      if (!slot) {
        slot = store.startNewFamilySlot(this.activeFamilyCode, this.activeSlotId, startChapter || 1);
      }
      this.loadedFamilySlot = slot;
      this.state.familyXp = slot.familyXp || 0;
      this.state.familyLevel = getLevelInfoFromXp(this.state.familyXp).level;
      this.state.lightShards = typeof slot.lightShards === "number" ? slot.lightShards : 40;
      this.weaponUpgrades = { ...(slot.weaponUpgrades || {}) };
      this.armorUpgrades = { ...(slot.armorUpgrades || {}) };
      this.unlockedSkillsByRole = {
        ayah: [...(slot.unlockedSkillsByRole?.ayah || [])],
        ibu: [...(slot.unlockedSkillsByRole?.ibu || [])],
        anak: [...(slot.unlockedSkillsByRole?.anak || [])],
        kakak: [...(slot.unlockedSkillsByRole?.kakak || [])],
      };
      this.familyAchievements = new Set(slot.achievements || ["ach_first_step"]);
      this.familyCosmetics = new Set(slot.unlockedCosmetics || ["aura_default"]);
      this.state.achievementsJson = JSON.stringify(Array.from(this.familyAchievements));
      this.state.unlockedCosmeticsJson = JSON.stringify(Array.from(this.familyCosmetics));
      saved = startChapter
        ? { chapter: Math.max(1, Math.min(6, Number(startChapter) || 1)) }
        : slot.puzzle || { chapter: slot.chapter || 1 };
    } else if (!freshStart && !this.isEphemeralTestRoom) {
      saved = store.getRoomSave(this.state.roomCode);
      if (startChapter) {
        saved = { ...(saved || {}), chapter: Math.max(1, Math.min(6, Number(startChapter) || 1)) };
      }
    } else if (startChapter && !this.isEphemeralTestRoom) {
      saved = { chapter: Math.max(1, Math.min(6, Number(startChapter) || 1)) };
    }
    if (!saved) return;
    const pz = this.state.puzzle;
    if (saved.courtyardGateOpen || saved.chapter >= 2) {
      pz.blockSolved = true;
      pz.drumSolved = true;
      pz.courtyardGateOpen = true;
      pz.blockX = PUZZLE_POS.blockPlate.x;
      pz.blockZ = PUZZLE_POS.blockPlate.z;
      pz.drumX = PUZZLE_POS.drumPlate.x;
      pz.drumZ = PUZZLE_POS.drumPlate.z;
      setKinematicPos(this.blockBody, pz.blockX, 0.92, pz.blockZ);
      setKinematicPos(this.drumBody, pz.drumX, 0.85, pz.drumZ);
      setKinematicPos(this.courtyardGateBody, 0, -5.0, PUZZLE_POS.courtyardGateCollider.cz);
      this.hallWaveSpawned = true;
    }
    if (saved.leverLatched || saved.chapter >= 3) {
      pz.leverLatched = true;
      pz.eastGateOpen = true;
      setKinematicPos(this.eastGateBody, PUZZLE_POS.eastGateCollider.cx, -4.5, PUZZLE_POS.eastGateCollider.cz);
    }
    if (saved.mirrorSolved || saved.chapter >= 3) {
      pz.mirror1Step = PUZZLE_POS.mirror1.targetStep;
      pz.mirror2Step = PUZZLE_POS.mirror2.targetStep;
      pz.mirrorSolved = true;
      pz.northGateOpen = true;
      setKinematicPos(this.northGateBody, PUZZLE_POS.northGateCollider.cx, -5.0, PUZZLE_POS.northGateCollider.cz);
    }
    if (saved.bridgeSolved || saved.chapter >= 4) {
      pz.bridgeSolved = true;
      this.sanctuaryWaveSpawned = true;
    }
    if (saved.keypadSolved || saved.chapter >= 5) {
      pz.keypadSolved = true;
    }
    if (typeof saved.sealSolvedCount === "number") {
      pz.sealSolvedCount = saved.sealSolvedCount;
      pz.bossDoorOpen = pz.sealSolvedCount >= pz.sealRequired;
      if (pz.bossDoorOpen) {
        setKinematicPos(this.bossGateBody, 0, -5.0, PUZZLE_POS.bossGateCollider.cz);
      }
    }
    if (saved.bossDefeated) {
      pz.bossDefeated = true;
    }
    pz.chapter = this.computeChapter();
  }

  computeChapter() {
    const pz = this.state.puzzle;
    if (pz.bossDefeated) return 7;
    if (pz.bossDoorOpen) return 6;
    if (pz.keypadSolved) return 5;
    if (pz.bridgeSolved) return 4;
    if (pz.mirrorSolved) return 3;
    if (pz.courtyardGateOpen) return 2;
    return 1;
  }

  saveToActiveFamilySlot(savedVia = "Otomatis") {
    if (!this.activeFamilyCode) return null;
    const pz = this.state.puzzle;
    const preferredAppearances = {};
    const preferredWeapons = {};
    const preferredArmors = {};
    const preferredCosmeticAuras = {};
    this.state.players.forEach((p, sid) => {
      const phys = this.bodies.get(sid);
      if (phys && Array.isArray(phys.unlockedSkills)) {
        this.unlockedSkillsByRole[p.role] = [...new Set(phys.unlockedSkills)];
      }
      preferredAppearances[p.role] = p.appearanceId;
      preferredWeapons[p.role] = p.weaponId;
      preferredArmors[p.role] = p.armorId;
      preferredCosmeticAuras[p.role] = p.cosmeticAuraId;
    });
    return store.saveFamilySlot(
      this.activeFamilyCode,
      this.activeSlotId,
      {
        chapter: pz.chapter || 1,
        familyXp: this.state.familyXp || 0,
        lightShards: this.state.lightShards ?? 40,
        unlockedSkillsByRole: this.unlockedSkillsByRole,
        weaponUpgrades: this.weaponUpgrades,
        armorUpgrades: this.armorUpgrades,
        achievements: Array.from(this.familyAchievements),
        unlockedCosmetics: Array.from(this.familyCosmetics),
        preferredAppearances,
        preferredWeapons,
        preferredArmors,
        preferredCosmeticAuras,
        puzzle: {
          chapter: pz.chapter || 1,
          courtyardGateOpen: pz.courtyardGateOpen,
          leverLatched: pz.leverLatched,
          mirrorSolved: pz.mirrorSolved,
          bridgeSolved: pz.bridgeSolved,
          keypadSolved: pz.keypadSolved,
          sealSolvedCount: pz.sealSolvedCount,
          bossDoorOpen: pz.bossDoorOpen,
          bossDefeated: pz.bossDefeated,
        },
      },
      savedVia
    );
  }

  handleRequestHint(sessionId, requestedTier = null) {
    const pz = this.state.puzzle;
    const nextTier = requestedTier
      ? Math.max(1, Math.min(3, Number(requestedTier)))
      : (pz.hintTier % 3) + 1;
    pz.hintTier = nextTier;

    let puzzleName = "Teka-Teki 1 — Gerbang Pelataran";
    let tiers = [
      "Perhatikan dua pelat bercahaya di depan gerbang kastil — ada dua benda berat di pelataran yang cocok diletakkan di sana.",
      "Ayah (Ksatria) dapat mendorong/menarik Balok Batu ke pelat kiri, sedangkan anggota lain menggulirkan Drum Kayu ke pelat kanan.",
      "Tahan [G] di dekat Balok/Drum untuk menarik atau dorong langsung sampai cincin pelat kiri & kanan menyala hijau — Gerbang Pelataran langsung terbuka!",
    ];

    if (pz.courtyardGateOpen && !pz.mirrorSolved) {
      puzzleName = "Teka-Teki 2 — Tuas & Sinar Cermin";
      tiers = [
        "Sinar cahaya di Aula Pilar terhalang jeruji besi di sisi timur. Cari cara menurunkan jeruji agar sinar bisa dipantulkan.",
        "Satu pemain berdiri menahan Tuas Gerbang Timur agar jeruji turun; pemain lain memutar Cermin 1 & Cermin 2 dengan tombol [G].",
        "Putar Cermin 1 hingga mengarah lurus ke timur menembus jeruji ke Cermin 2, lalu putar Cermin 2 mengarah ke Kristal Fokus di atas tangga!",
      ];
    } else if (pz.mirrorSolved && !pz.bridgeSolved) {
      puzzleName = "Teka-Teki 3 — Jurang Jembatan Bayang";
      tiers = [
        "Di balik gerbang utara ada jurang dalam, tetapi jalur batu sejatinya terlihat dari alam yang berbeda.",
        "Anak menekan [Q] untuk masuk Dunia Bayang agar pijakan jembatan terlihat jelas, lalu memandu Ayah lewat sinyal cepat.",
        "Anak melihat ubin bercahaya biru di Dunia Bayang -> pandu keluarga melangkah lurus ke dua pelat kembar di sisi utara jurang!",
      ];
    } else if (pz.bridgeSolved && !pz.keypadSolved) {
      puzzleName = "Teka-Teki 4 — Kunci 3 Angka Dua Dunia";
      tiers = [
        "Segel pelataran meminta kombinasi 3 angka yang terpencar di Dunia Cahaya, Dunia Bayang, dan Kristal Fokus.",
        "Angka I ada di prasasti Dunia Cahaya, Angka II hanya tampak saat Anak masuk Dunia Bayang [Q], dan Angka III ada pada Kristal.",
        `Masukkan 3 angka berurutan di papan tombol: ${pz.lightDigit} - ${this.shadowDigitSecret} - ${pz.crystalDigit}!`,
      ];
    } else if (pz.keypadSolved && !pz.bossDoorOpen) {
      puzzleName = "Teka-Teki 5 — Segel Ilmu Pintu Bos";
      tiers = [
        "Pintu Singgasana Bos disegel oleh 2 pertanyaan ilmu yang harus dipecahkan bersama keluarga.",
        "Dekati pintu bos dan tekan [G] — satu pemain membacakan soalnya, pemain lain memilih jawaban yang tepat tanpa hukuman jika salah.",
        "Selesaikan 2 soal bersama untuk membuka Pintu Singgasana Panglima Kabut Kuno!",
      ];
    } else if (pz.bossDoorOpen) {
      puzzleName = "Singgasana Bos — Panglima Kabut Kuno";
      tiers = [
        "Bekerja samalah saat Bos mengangkat perisai bayangan — jangan lupa saling menyembuhkan!",
        "Tahan [K] untuk menangkis serangan besar Bos, Ibu gunakan [H] untuk menyembuhkan keluarga, dan kumpulkan Energi Jurus Keluarga [E].",
        "Saat energi tim 100%, tekan [E] (Jurus Keluarga) untuk memecahkan Perisai Bos dan pulihkan Kristal Cahaya!",
      ];
    }

    const text = `Petunjuk Tingkat ${nextTier}/3 (${puzzleName}): ${tiers[nextTier - 1]}`;
    this.broadcast("hint_response", {
      tier: nextTier,
      puzzleName,
      text,
    });
  }

  handleCampfireGratitude(sessionId, rawMessage = "") {
    const player = this.state.players.get(sessionId);
    if (!player) return;
    const pz = this.state.puzzle;
    const safeMsg =
      String(rawMessage || "").trim().slice(0, 110) ||
      `Terima kasih keluargaku sudah berjuang bersama di Kastil Tua!`;

    // Full warm rest at Campfire
    this.state.teamEnergy = 100;
    this.state.players.forEach((p) => {
      p.downed = false;
      p.reviveProgress = 0;
      p.hp = p.maxHp;
    });

    const firstTime = !pz.sideCampfireDone;
    pz.sideCampfireDone = true;
    pz.campfireThanksCount = Math.min(99, (pz.campfireThanksCount || 0) + 1);

    if (firstTime) {
      this.awardFamilyXpAndShards(40, 20, "Misi Sampingan: Api Unggun Syukur!", "ach_revive");
    } else {
      this.awardFamilyXpAndShards(10, 5, "Momen Syukur Api Unggun");
    }

    this.broadcast("campfire_event", {
      by: player.name,
      role: player.role,
      message: safeMsg,
      thanksCount: pz.campfireThanksCount,
      firstTime,
      text: `Api Unggun · ${player.name}: "${safeMsg}" (HP & Energi Keluarga 100%)`,
    });
  }

  handleSaveShrine(sessionId) {
    const player = this.state.players.get(sessionId);
    if (!player) return;
    const pz = this.state.puzzle;
    pz.chapter = this.computeChapter();
    // Always also persist room save + family slot if logged in
    if (!this.isEphemeralTestRoom) {
      store.saveRoomProgress(this.state.roomCode, {
        chapter: pz.chapter,
        courtyardGateOpen: pz.courtyardGateOpen,
        leverLatched: pz.leverLatched,
        mirrorSolved: pz.mirrorSolved,
        bridgeSolved: pz.bridgeSolved,
        keypadSolved: pz.keypadSolved,
        sealSolvedCount: pz.sealSolvedCount,
        bossDoorOpen: pz.bossDoorOpen,
        bossDefeated: pz.bossDefeated,
      });
    }
    const savedSlot = this.saveToActiveFamilySlot("Prasasti Cahaya");
    // Restore family HP at Prasasti Cahaya (classic RPG save shrine!)
    this.state.players.forEach((p) => {
      if (!p.downed) p.hp = p.maxHp;
    });
    this.broadcast("shrine_saved", {
      by: player.name,
      slotId: this.activeSlotId,
      familyCode: this.activeFamilyCode || this.state.roomCode,
      chapter: pz.chapter,
      familyLevel: this.state.familyLevel || 1,
      lightShards: this.state.lightShards ?? 40,
      savedAt: savedSlot?.updatedAt || new Date().toISOString(),
      text: this.activeFamilyCode
        ? `Prasasti Cahaya: Progres Bab ${pz.chapter} & seluruh koleksi tersimpan di Slot ${this.activeSlotId} (${this.activeFamilyCode})!`
        : `Prasasti Cahaya: Progres Bab ${pz.chapter} tersimpan & HP keluarga pulih penuh!`,
    });
  }

  syncFamilyProgressionToAllPlayers() {
    const info = getLevelInfoFromXp(this.state.familyXp);
    this.state.familyLevel = info.level;
    this.state.achievementsJson = JSON.stringify(Array.from(this.familyAchievements));
    this.state.unlockedCosmeticsJson = JSON.stringify(Array.from(this.familyCosmetics));

    this.state.players.forEach((p, sid) => {
      const phys = this.bodies.get(sid);
      const unlocked = Array.isArray(phys?.unlockedSkills) ? phys.unlockedSkills : [];
      p.level = info.level;
      p.xp = info.xp;
      p.skillPoints = Math.max(0, info.level - unlocked.length);
      p.unlockedSkillsJson = JSON.stringify(unlocked);
      p.weaponUpgrade = this.weaponUpgrades[p.weaponId] || 0;
      p.armorUpgrade = this.armorUpgrades[p.armorId] || 0;
      const newMaxHp = this.computePlayerMaxHp(p.role, p.armorId, p.armorUpgrade, unlocked);
      if (newMaxHp !== p.maxHp) {
        const ratio = p.maxHp > 0 ? p.hp / p.maxHp : 1;
        p.maxHp = newMaxHp;
        if (!p.downed) p.hp = Math.min(p.maxHp, Math.max(1, Math.round(p.maxHp * ratio)));
      }
      if (phys?.email) {
        store.updateUserProgress(phys.email, {
          setXp: info.xp,
          lightShards: this.state.lightShards,
          unlockedSkills: unlocked,
          weaponUpgrades: this.weaponUpgrades,
          armorUpgrades: this.armorUpgrades,
          achievements: Array.from(this.familyAchievements),
          unlockedCosmetics: Array.from(this.familyCosmetics),
          cosmeticAuraId: p.cosmeticAuraId,
        });
      }
    });
    if (this.activeFamilyCode) {
      this.saveToActiveFamilySlot("Otomatis");
    }
  }

  awardFamilyXpAndShards(xpGain = 0, shardGain = 0, reason = "", achievementId = null) {
    const bal = store.getGameBalance();
    const scaledXp = xpGain > 0 ? Math.max(1, Math.round(xpGain * (bal.xpMultiplier || 1.0))) : 0;
    const scaledShards = shardGain > 0 ? Math.max(1, Math.round(shardGain * (bal.shardMultiplier || 1.0))) : 0;
    const prevLv = this.state.familyLevel || 1;
    if (scaledXp > 0) this.state.familyXp = Math.min(60000, (this.state.familyXp || 0) + scaledXp);
    if (scaledShards > 0) this.state.lightShards = Math.min(60000, (this.state.lightShards || 0) + scaledShards);

    let unlockedCosmeticName = "";
    if (achievementId && ACHIEVEMENTS.some((a) => a.id === achievementId)) {
      if (!this.familyAchievements.has(achievementId)) {
        this.familyAchievements.add(achievementId);
        for (const c of COSMETIC_CLOAKS) {
          if (c.achievementId === achievementId && !this.familyCosmetics.has(c.id)) {
            this.familyCosmetics.add(c.id);
            unlockedCosmeticName = c.name;
          }
        }
      }
    }

    this.syncFamilyProgressionToAllPlayers();
    const newLv = this.state.familyLevel;

    if (newLv > prevLv) {
      this.broadcast("puzzle_notice", {
        text: `🎉 Naik Level Keluarga ke Lv.${newLv}! Seluruh anggota mendapat +1 Poin Jurus di Buku Koleksi [I].`,
      });
    } else if (unlockedCosmeticName) {
      this.broadcast("puzzle_notice", {
        text: `✨ Pencapaian Terbuka! Kosmetik baru: ${unlockedCosmeticName} (buka Koleksi [I]).`,
      });
    } else if (reason && (xpGain > 0 || shardGain > 0)) {
      this.broadcast("collection_event", {
        xpGain,
        shardGain,
        reason,
        familyLevel: newLv,
        familyXp: this.state.familyXp,
        lightShards: this.state.lightShards,
      });
    }
  }

  handleUnlockSkill(sessionId, skillId) {
    const player = this.state.players.get(sessionId);
    const phys = this.bodies.get(sessionId);
    if (!player || !phys) return;
    const tree = getSkillTreeForRole(player.role);
    const spec = tree.find((s) => s.id === skillId);
    if (!spec) return;
    if (!Array.isArray(phys.unlockedSkills)) phys.unlockedSkills = [];
    if (phys.unlockedSkills.includes(spec.id)) return;
    if (spec.req && !phys.unlockedSkills.includes(spec.req)) {
      phys.client?.send("puzzle_notice", { text: "Buka jurus sebelumnya di pohon jurus terlebih dahulu." });
      return;
    }
    if (player.skillPoints <= 0) {
      phys.client?.send("puzzle_notice", { text: "Poin Jurus belum cukup — kumpulkan XP Keluarga dari tarung & teka-teki!" });
      return;
    }
    phys.unlockedSkills.push(spec.id);
    this.syncFamilyProgressionToAllPlayers();
    phys.client?.send("puzzle_notice", { text: `🌟 Jurus dibuka: ${spec.icon} ${spec.name} (${spec.desc})` });
  }

  handleUpgradeGear(sessionId, kind, targetId) {
    const player = this.state.players.get(sessionId);
    const phys = this.bodies.get(sessionId);
    if (!player || !phys) return;
    const id = String(targetId || (kind === "weapon" ? player.weaponId : player.armorId));
    const map = kind === "weapon" ? this.weaponUpgrades : this.armorUpgrades;
    const curLv = map[id] || 0;
    if (curLv >= MAX_UPGRADE_LEVEL) {
      phys.client?.send("puzzle_notice", { text: "Perlengkapan ini sudah mencapai tingkat maksimal (+5)!" });
      return;
    }
    const cost = getUpgradeCost(curLv);
    if ((this.state.lightShards || 0) < cost) {
      phys.client?.send("puzzle_notice", { text: `Serpihan Cahaya kurang (${this.state.lightShards}/${cost}). Kalahkan musuh atau selesaikan teka-teki!` });
      return;
    }
    this.state.lightShards -= cost;
    map[id] = curLv + 1;
    this.syncFamilyProgressionToAllPlayers();
    phys.client?.send("puzzle_notice", {
      text: `⚒️ Berhasil tingkatkan ${kind === "weapon" ? "Senjata" : "Zirah"} ke +${curLv + 1}!`,
    });
  }

  handleEquipCosmetic(sessionId, cosmeticAuraId) {
    const player = this.state.players.get(sessionId);
    const phys = this.bodies.get(sessionId);
    if (!player || !phys) return;
    const id = String(cosmeticAuraId || "aura_default");
    if (!this.familyCosmetics.has(id)) {
      phys.client?.send("puzzle_notice", { text: "Kosmetik ini belum terbuka. Selesaikan pencapaian untuk membukanya!" });
      return;
    }
    // Kosmetik HANYA mengubah tampilan visual, TIDAK mengubah stat kekuatan sedikit pun!
    player.cosmeticAuraId = id;
    if (phys.email) {
      store.updateUserProgress(phys.email, { cosmeticAuraId: id });
    }
    this.broadcast("combat_event", {
      type: "equip_changed",
      playerId: sessionId,
      x: player.x,
      y: player.y + 1.0,
      z: player.z,
    });
  }

  persistProgressAndReward(xpGain = 30) {
    const pz = this.state.puzzle;
    pz.chapter = this.computeChapter();
    if (!this.isEphemeralTestRoom) {
      store.saveRoomProgress(this.state.roomCode, {
        chapter: pz.chapter,
        courtyardGateOpen: pz.courtyardGateOpen,
        leverLatched: pz.leverLatched,
        mirrorSolved: pz.mirrorSolved,
        bridgeSolved: pz.bridgeSolved,
        keypadSolved: pz.keypadSolved,
        sealSolvedCount: pz.sealSolvedCount,
        bossDoorOpen: pz.bossDoorOpen,
        bossDefeated: pz.bossDefeated,
      });
    }
    const ach = pz.bossDefeated ? "ach_boss" : pz.courtyardGateOpen || pz.mirrorSolved ? "ach_puzzle" : null;
    this.awardFamilyXpAndShards(xpGain, Math.max(12, Math.round(xpGain * 0.4)), "Misi & Teka-Teki", ach);
    this.bodies.forEach((phys, sid) => {
      const p = this.state.players.get(sid);
      if (phys.email && p) {
        store.updateUserProgress(phys.email, {
          chapterReached: pz.chapter,
          lastRoomCode: this.state.roomCode,
          preferredRole: p.role,
        });
      }
    });
  }

  startOrSendSealQuiz(requesterId) {
    const pz = this.state.puzzle;
    if (!pz.keypadSolved) {
      this.bodies.get(requesterId)?.client?.send("puzzle_notice", {
        text: "Buka Kunci 3 Angka Dua Dunia dulu sebelum membuka Segel Ilmu Pintu Bos!",
      });
      return;
    }
    if (pz.bossDoorOpen) {
      this.bodies.get(requesterId)?.client?.send("puzzle_notice", {
        text: "Segel Ilmu Pintu Bos sudah terbuka semua!",
      });
      return;
    }

    const allQuestions = store.listQuestions();
    if (!this.activeQuiz || !allQuestions.some((q) => q.id === this.activeQuiz.questionId)) {
      const pool = allQuestions.filter((q) => !this.usedQuestionIds.has(q.id));
      const chosen = (pool.length > 0 ? pool : allQuestions)[
        Math.floor(Math.random() * (pool.length > 0 ? pool.length : allQuestions.length))
      ];
      const playerIds = Array.from(this.state.players.keys());
      let readerId = requesterId;
      let answererId = requesterId;
      if (playerIds.length >= 2) {
        // Rotate reader & answerer on each seal so everyone gets a turn!
        const offset = pz.sealSolvedCount % playerIds.length;
        readerId = playerIds[offset];
        answererId = playerIds[(offset + 1) % playerIds.length];
      }
      this.activeQuiz = {
        questionId: chosen.id,
        readerId,
        answererId,
      };
    }

    const q = allQuestions.find((item) => item.id === this.activeQuiz.questionId);
    if (!q) return;

    const soloMode = this.state.players.size < 2;
    const readerName = this.state.players.get(this.activeQuiz.readerId)?.name || "Pembaca";
    const answererName = this.state.players.get(this.activeQuiz.answererId)?.name || "Penjawab";

    this.bodies.forEach((phys, sid) => {
      const isReader = soloMode || sid === this.activeQuiz.readerId;
      const isAnswerer = soloMode || sid === this.activeQuiz.answererId;
      phys.client?.send("seal_quiz_state", {
        active: true,
        soloMode,
        sealIndex: pz.sealSolvedCount + 1,
        sealTotal: pz.sealRequired,
        subject: q.subject,
        readerName,
        answererName,
        role: soloMode ? "both" : isReader ? "reader" : isAnswerer ? "answerer" : "observer",
        question: isReader ? q.question : null,
        options: isAnswerer ? q.options : null,
      });
    });
  }

  handleSealQuizAnswer(client, choiceIndex) {
    const pz = this.state.puzzle;
    if (!this.activeQuiz || pz.bossDoorOpen) return;
    const soloMode = this.state.players.size < 2;
    if (!soloMode && client.sessionId !== this.activeQuiz.answererId) {
      client.send("puzzle_notice", {
        text: "Giliran temanmu yang menekan tombol jawaban setelah kamu membacakan soalnya!",
      });
      return;
    }

    const q = store.listQuestions().find((item) => item.id === this.activeQuiz.questionId);
    if (!q) return;

    const isCorrect = choiceIndex === q.correctIndex;
    store.recordQuestionAttempt(q.id, isCorrect);

    if (!isCorrect) {
      // Wrong answer = NO punishment ("Salah tidak dihukum")
      this.broadcast("seal_quiz_feedback", {
        correct: false,
        text: "Belum tepat — tidak ada hukuman! Diskusikan lagi bersama pembaca soal.",
      });
      return;
    }

    // Correct answer = short educational explanation ("benar diberi penjelasan singkat")
    this.usedQuestionIds.add(q.id);
    this.activeQuiz = null;
    pz.sealSolvedCount += 1;
    if (pz.sealSolvedCount >= pz.sealRequired) {
      pz.bossDoorOpen = true;
      setKinematicPos(this.bossGateBody, 0, -5.0, PUZZLE_POS.bossGateCollider.cz);
    }
    this.persistProgressAndReward(50);

    this.broadcast("seal_quiz_feedback", {
      correct: true,
      explanation: q.explanation,
      sealSolvedCount: pz.sealSolvedCount,
      sealTotal: pz.sealRequired,
      bossDoorOpen: pz.bossDoorOpen,
    });

    if (!pz.bossDoorOpen) {
      setTimeout(() => {
        if (this.state.players.size > 0 && !this.state.puzzle.bossDoorOpen) {
          const firstId = Array.from(this.state.players.keys())[0];
          if (firstId) this.startOrSendSealQuiz(firstId);
        }
      }, 2600);
    }
  }

  getCurrentHint() {
    const pz = this.state.puzzle;
    if (!pz.courtyardGateOpen) {
      return "Zona 1 (Halaman): Ayah dorong/tarik (tahan G) Balok Kiri ke pelat kiri, teman dorong/tarik Drum Kanan ke pelat kanan!";
    }
    if (!pz.mirrorSolved) {
      return "Zona 2 (Aula): Arahkan Cermin 1 (G) ke timur. 1 pemain tahan Tuas agar jeruji turun & cahaya tembus ke Cermin 2, teman masuk memutar Cermin 2 ke Kristal Balkon!";
    }
    if (!pz.bridgeSolved) {
      return "Zona 3 (Jurang): Anak aktifkan Dunia Bayang (Q) untuk melihat Jembatan Bayang & memandu Ayah ke 2 Pelat Kembar Seberang!";
    }
    if (!pz.keypadSolved) {
      return "Zona 4 (Pelataran Segel): Buka kunci 3 angka di Gerbang Utara (G) dari Angka Cahaya (kiri balkon), Bayang (kanan balkon - Anak), & Kristal!";
    }
    if (!pz.bossDoorOpen) {
      return "Zona 5 (Segel Ilmu): Tekan G di depan Pintu Bos untuk menjawab 2 Soal Pelajaran bersama keluarga!";
    }
    if (!pz.bossDefeated) {
      return "Zona 6 (Singgasana Bos): Hindari lingkaran hentakan Bos! Saat Perisai Bayang Bos aktif di Fase 2, pecahkan dengan Dunia Bayang Anak (Q) atau Jurus Gabungan (E)!";
    }
    return "Kristal Cahaya telah pulih! Selamat atas kemenangan ekspedisi keluarga!";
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

    // 1. Courtyard Heavy Stone Block (Ayah push & pull)
    const bs = PUZZLE_POS.blockStart;
    this.blockBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(bs.x, 0.92, bs.z)
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(
        PUZZLE_POS.blockHalfSize,
        0.92,
        PUZZLE_POS.blockHalfSize
      ).setCollisionGroups(worldGroup),
      this.blockBody
    );

    // 2. Courtyard Wooden Drum (Any player push & pull!)
    const ds = PUZZLE_POS.drumStart;
    this.drumBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(ds.x, 0.85, ds.z)
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.68, 0.85, 0.68).setCollisionGroups(worldGroup),
      this.drumBody
    );

    // 3. Courtyard Entrance Gate (at z = +10.1)
    const cg = PUZZLE_POS.courtyardGateCollider;
    this.courtyardGateBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(cg.cx, cg.cy, cg.cz)
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(cg.hx, cg.hy, cg.hz).setCollisionGroups(worldGroup),
      this.courtyardGateBody
    );

    // 4. East Mirror Alcove Gate (blocks both players AND the light beam until Lever is held!)
    const eg = PUZZLE_POS.eastGateCollider;
    this.eastGateBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(eg.cx, eg.cy, eg.cz)
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(eg.hx, eg.hy, eg.hz).setCollisionGroups(worldGroup),
      this.eastGateBody
    );

    // 5. North Balcony Gate (into Shadow Bridge Chasm)
    const ng = PUZZLE_POS.northGateCollider;
    this.northGateBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(ng.cx, ng.cy, ng.cz)
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(ng.hx, ng.hy, ng.hz).setCollisionGroups(worldGroup),
      this.northGateBody
    );

    // 6. Grand Boss Sanctum Gate (at z = -39.8, opens when 2 Educational Quiz Seals are solved!)
    const bg = PUZZLE_POS.bossGateCollider;
    this.bossGateBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(bg.cx, bg.cy, bg.cz)
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(bg.hx, bg.hy, bg.hz).setCollisionGroups(worldGroup),
      this.bossGateBody
    );
  }

  resetPuzzleProgress() {
    const pz = this.state.puzzle;
    if (!pz.courtyardGateOpen) {
      pz.blockX = PUZZLE_POS.blockStart.x;
      pz.blockZ = PUZZLE_POS.blockStart.z;
      pz.blockSolved = false;
      setKinematicPos(this.blockBody, pz.blockX, 0.92, pz.blockZ);

      pz.drumX = PUZZLE_POS.drumStart.x;
      pz.drumZ = PUZZLE_POS.drumStart.z;
      pz.drumSolved = false;
      setKinematicPos(this.drumBody, pz.drumX, 0.85, pz.drumZ);
    } else if (!pz.northGateOpen) {
      pz.mirror1Step = 0;
      pz.mirror2Step = 3;
      pz.mirrorSolved = false;
    } else {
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
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + footOffset, z)
    );
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(
        MOVE_CONFIG.capsuleHalfHeight,
        MOVE_CONFIG.capsuleRadius
      ).setCollisionGroups((0x0004 << 16) | 0x0005),
      body
    );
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
      spawnTimer: 0.65,
      hitTimer: 0,
      hitstopTimer: 0,
      stunTimer: 0,
      attackTimer: 0,
      attackStruck: false,
      cooldownTimer: 0.6 + Math.random() * 0.5,
      slamCooldown: kind === "boss" ? 5.0 : 9999,
      slamWindup: 0,
      shieldHits: 0,
      deathTimer: 0,
      dying: false,
    });
    return id;
  }

  getAliveEnemyCount() {
    let count = 0;
    this.enemyActors.forEach((act) => {
      if (!act.dying) count++;
    });
    return count;
  }

  // Langkah 4: Wave 1 (4) -> Wave 2 (6) -> Wave 3 (8, max 6 active!) -> Wave 4 (Duel Keroyokan Bos & Anak Buah!)
  startCombatWave(waveNum = 1, zone = "courtyard") {
    this.clearEnemiesAndProjectiles();
    this.waveQueue = [];
    this.state.arenaMode = true;
    this.state.wave = waveNum;
    this.arenaZone = zone;

    const baseZ = zone === "boss" ? -49.5 : zone === "hall" ? 1.0 : 16.5;
    const baseY = zone === "boss" ? 4.15 : 0.15;
    const spots = [
      [-4.2, baseZ - 1.2],
      [-1.8, baseZ - 2.0],
      [1.8, baseZ - 2.0],
      [4.2, baseZ - 1.2],
      [-3.2, baseZ + 1.4],
      [3.2, baseZ + 1.4],
      [0.0, baseZ - 2.8],
      [0.0, baseZ + 1.6],
    ];

    if (waveNum === 1) {
      // Gelombang 1: 4 Musuh
      const kinds = ["minion", "warrior", "minion", "mage"];
      kinds.forEach((k, i) => {
        this.waveQueue.push({ kind: k, x: spots[i][0], y: baseY, z: spots[i][1], yaw: 0 });
      });
      this.state.waveTotal = 4;
      this.state.waveRemaining = 4;
      this.broadcast("combat_event", { type: "wave_start", wave: 1, total: 4, text: "⚔️ Gelombang 1/3: 4 Penjaga Kuil Maju!" });
    } else if (waveNum === 2) {
      // Gelombang 2: 6 Musuh
      const kinds = ["minion", "warrior", "mage", "minion", "warrior", "mage"];
      kinds.forEach((k, i) => {
        this.waveQueue.push({ kind: k, x: spots[i][0], y: baseY, z: spots[i][1], yaw: 0 });
      });
      this.state.waveTotal = 6;
      this.state.waveRemaining = 6;
      this.broadcast("combat_event", { type: "wave_start", wave: 2, total: 6, text: "⚔️ Gelombang 2/3: 6 Pasukan Tengkorak Mengepung!" });
    } else if (waveNum === 3) {
      // Gelombang 3: 8 Musuh (maks 6 aktif sekaligus di arena!)
      const kinds = ["minion", "warrior", "mage", "minion", "warrior", "mage", "warrior", "minion"];
      kinds.forEach((k, i) => {
        this.waveQueue.push({ kind: k, x: spots[i][0], y: baseY, z: spots[i][1], yaw: 0 });
      });
      this.state.waveTotal = 8;
      this.state.waveRemaining = 8;
      this.broadcast("combat_event", { type: "wave_start", wave: 3, total: 8, text: "⚔️ Gelombang 3/3: 8 Pasukan Elit (Maks 6 di Arena)!" });
    } else {
      // Gelombang 4: DUEL KEROYOKAN BOS & ANAK BUAH!
      const pz = this.state.puzzle;
      pz.bossDefeated = false;
      this.bossSpawned = true;
      this.bossEnemyId = this.spawnEnemy("boss", 0, baseY, baseZ - 2.2, 0);
      pz.bossActive = true;
      pz.bossPhase = 1;
      pz.bossShield = false;
      pz.bossHp = ENEMY_TYPES.boss.maxHp;
      pz.bossMaxHp = ENEMY_TYPES.boss.maxHp;

      // Spawn 4 anak buah alongside the Boss (total 5 active <= 6 max!) + 2 queued reinforcements
      const adds = ["minion", "warrior", "mage", "minion", "warrior", "mage"];
      adds.forEach((k, i) => {
        this.waveQueue.push({ kind: k, x: spots[i][0], y: baseY, z: spots[i][1], yaw: 0 });
      });
      this.state.waveTotal = 7; // 1 Boss + 6 Anak Buah
      this.state.waveRemaining = 7;
      this.bossMinionReinforceTimer = 9.0;
      this.broadcast("combat_event", {
        type: "boss_intro",
        name: `${ENEMY_TYPES.boss.name} & Pasukan Pengawal`,
        x: 0,
        y: baseY,
        z: baseZ - 2.2,
      });
    }

    this.drainWaveQueue();
  }

  drainWaveQueue() {
    while (this.waveQueue.length > 0 && this.getAliveEnemyCount() < MAX_ACTIVE_ENEMIES) {
      const next = this.waveQueue.shift();
      this.spawnEnemy(next.kind, next.x, next.y, next.z, next.yaw);
    }
  }

  spawnBossEncounter() {
    if (this.bossSpawned || this.state.puzzle.bossDefeated) return;
    this.bossSpawned = true;
    const bs = PUZZLE_POS.bossSpawn;
    this.bossEnemyId = this.spawnEnemy("boss", bs.x, bs.y, bs.z, 0);
    // Duel keroyokan Bos + 3 anak buah pengawal awal (total 4 aktif <= 6 maks!)
    this.spawnEnemy("minion", -4.2, bs.y, bs.z + 2.2, 0);
    this.spawnEnemy("warrior", 4.2, bs.y, bs.z + 2.2, 0);
    this.spawnEnemy("mage", 0.0, bs.y, bs.z - 2.5, 0);
    const pz = this.state.puzzle;
    pz.bossActive = true;
    pz.bossPhase = 1;
    pz.bossShield = false;
    pz.bossHp = ENEMY_TYPES.boss.maxHp;
    pz.bossMaxHp = ENEMY_TYPES.boss.maxHp;
    this.state.wave = 4;
    this.state.waveTotal = 4;
    this.state.waveRemaining = 4;
    this.broadcast("combat_event", {
      type: "boss_intro",
      name: `${ENEMY_TYPES.boss.name} & Anak Buah`,
      x: bs.x,
      y: bs.y,
      z: bs.z,
    });
  }

  spawnZoneEnemies(zone = "courtyard") {
    this.clearEnemiesAndProjectiles();
    let layout = [];
    if (zone === "courtyard") {
      this.state.wave = 1;
      layout = [
        { kind: "minion", x: -2.2, y: 0.15, z: 16.5, yaw: 0 },
        { kind: "warrior", x: 0.0, y: 0.15, z: 15.2, yaw: 0 },
        { kind: "mage", x: 2.6, y: 0.15, z: 15.8, yaw: 0 },
      ];
    } else if (zone === "hall") {
      this.state.wave = 2;
      layout = [
        { kind: "minion", x: -3.2, y: 0.15, z: 0.2, yaw: 0 },
        { kind: "warrior", x: 2.2, y: 0.15, z: -0.8, yaw: 0 },
        { kind: "mage", x: -2.4, y: 4.15, z: -8.2, yaw: 0 },
      ];
    } else if (zone === "sanctuary") {
      this.state.wave = 3;
      layout = [
        { kind: "warrior", x: -3.2, y: 4.15, z: -31.5, yaw: 0 },
        { kind: "warrior", x: 3.2, y: 4.15, z: -31.5, yaw: 0 },
        { kind: "mage", x: 0.0, y: 4.15, z: -34.0, yaw: 0 },
      ];
    }
    for (const item of layout) {
      this.spawnEnemy(item.kind, item.x, item.y, item.z, item.yaw);
    }
  }

  spawnActiveZoneWave() {
    const pz = this.state.puzzle;
    this.state.teamEnergy = 100;
    this.state.players.forEach((p) => {
      p.hp = p.maxHp;
      p.downed = false;
      p.reviveProgress = 0;
    });
    if (pz.bridgeSolved) this.spawnZoneEnemies("sanctuary");
    else if (pz.courtyardGateOpen) this.spawnZoneEnemies("hall");
    else this.spawnZoneEnemies("courtyard");
  }

  computePlayerMaxHp(role, armorId, armorUpgrade = 0, unlockedSkills = []) {
    const hero = getHeroSpec(role);
    const armor = getArmorSpec(armorId);
    const relicBonus = this.state.puzzle.secretRelicFound ? 25 : 0;
    const skillBonuses = computeSkillBonuses(role, unlockedSkills);
    return (
      hero.baseHp +
      armor.hpBonus +
      getArmorUpgradeHpBonus(armorUpgrade) +
      skillBonuses.hpBonus +
      relicBonus
    );
  }

  applyPlayerLoadout(sessionId, patch = {}) {
    const player = this.state.players.get(sessionId);
    const phys = this.bodies.get(sessionId);
    if (!player || !phys) return;

    const hero = getHeroSpec(player.role);
    let equipChanged = false;

    if (patch.weaponId && hero.weapons.some((w) => w.id === patch.weaponId)) {
      if (player.weaponId !== patch.weaponId) {
        player.weaponId = patch.weaponId;
        player.weaponUpgrade = this.weaponUpgrades[player.weaponId] || 0;
        equipChanged = true;
      }
    }

    if (patch.armorId && ARMOR_SETS[patch.armorId]) {
      if (player.armorId !== patch.armorId) {
        const oldRatio = player.maxHp > 0 ? player.hp / player.maxHp : 1;
        player.armorId = patch.armorId;
        player.armorUpgrade = this.armorUpgrades[player.armorId] || 0;
        player.maxHp = this.computePlayerMaxHp(
          player.role,
          player.armorId,
          player.armorUpgrade,
          phys.unlockedSkills || []
        );
        player.hp = player.downed ? 0 : Math.max(1, Math.round(player.maxHp * oldRatio));
        equipChanged = true;
      }
    }

    if (patch.appearanceId && APPEARANCES[patch.appearanceId]?.role === player.role) {
      if (player.appearanceId !== patch.appearanceId) {
        player.appearanceId = patch.appearanceId;
        equipChanged = true;
      }
    }

    if (patch.activeItemId && CONSUMABLE_ITEMS[patch.activeItemId]) {
      player.activeItemId = patch.activeItemId;
      player.itemCharges = phys.inventory[patch.activeItemId] ?? 0;
    }

    if (phys.email) {
      store.updateUserProgress(phys.email, {
        preferredRole: player.role,
        preferredAppearance: player.appearanceId,
        preferredWeapon: player.weaponId,
        preferredArmor: player.armorId,
        preferredItem: player.activeItemId,
      });
    }

    if (equipChanged) {
      this.broadcast("combat_event", {
        type: "equip_changed",
        playerId: sessionId,
        x: player.x,
        y: player.y + 1.0,
        z: player.z,
      });
    }
  }

  tryTriggerHealSkill(sessionId) {
    const player = this.state.players.get(sessionId);
    const phys = this.bodies.get(sessionId);
    if (!player || !phys || player.downed) return false;

    const hero = getHeroSpec(player.role);
    if (!hero.canHealSkill) {
      phys.client?.send("puzzle_notice", {
        text: "Jurus Lingkaran Penyembuh [H] khusus peran Bunda (Tabib/Healer)! Gunakan Item Ramuan [R] untuk pulih.",
      });
      return false;
    }
    if (phys.healCooldownTimer > 0) {
      phys.client?.send("puzzle_notice", {
        text: `Jurus Sembuh sedang mengisi energi (${Math.ceil(phys.healCooldownTimer)}d)...`,
      });
      return false;
    }

    const weapon = getWeaponSpec(player.role, player.weaponId);
    const armor = getArmorSpec(player.armorId);
    const skillBonuses = computeSkillBonuses(player.role, phys.unlockedSkills || []);
    const healAmount = Math.round(
      48 * (weapon.healPowerMult || 1.0) * (armor.healMult || 1.0) * (skillBonuses.healMult || 1.0)
    );

    phys.healCooldownTimer = Math.max(2.5, (weapon.healCooldown || 6.5) - (skillBonuses.healCdReduce || 0));
    player.healCooldown = Math.ceil(phys.healCooldownTimer);
    phys.coopTimer = 0.52;
    phys.actionAnim = "heal_cast";

    let healedCount = 0;
    this.state.players.forEach((ally, allyId) => {
      const dist = Math.hypot(ally.x - player.x, ally.z - player.z);
      if (dist > 7.5) return;
      if (ally.downed) {
        ally.reviveProgress = Math.min(1, ally.reviveProgress + 0.6);
        if (ally.reviveProgress >= 1) {
          ally.downed = false;
          ally.reviveProgress = 0;
          ally.hp = Math.round(ally.maxHp * 0.65);
          const aPhys = this.bodies.get(allyId);
          if (aPhys) {
            aPhys.standupTimer = 0.7;
            aPhys.invulnTimer = 2.0;
          }
          this.broadcast("combat_event", {
            type: "player_revived",
            targetId: allyId,
            name: ally.name,
            x: ally.x,
            y: ally.y,
            z: ally.z,
          });
        }
        healedCount++;
      } else {
        ally.hp = Math.min(ally.maxHp, ally.hp + healAmount);
        healedCount++;
      }
    });

    if (healedCount > 0) {
      this.awardFamilyXpAndShards(20, 8, "Menolong Keluarga", "ach_revive");
    }

    this.broadcast("combat_event", {
      type: "heal_wave",
      healerId: sessionId,
      healerName: player.name,
      amount: healAmount,
      count: healedCount,
      x: player.x,
      y: player.y + 0.15,
      z: player.z,
    });
    return true;
  }

  tryUseActiveItem(sessionId) {
    const player = this.state.players.get(sessionId);
    const phys = this.bodies.get(sessionId);
    if (!player || !phys || player.downed) return false;
    if (phys.itemCooldownTimer > 0) return false;

    const itemId = player.activeItemId || "ramuan_cahaya";
    const spec = getItemSpec(itemId);
    const charges = phys.inventory[itemId] ?? 0;
    if (charges <= 0) {
      phys.client?.send("puzzle_notice", {
        text: `${spec.name} habis! Kalahkan musuh untuk mendapat persediaan atau ganti item lain.`,
      });
      return false;
    }

    const armor = getArmorSpec(player.armorId);
    phys.inventory[itemId] = charges - 1;
    player.itemCharges = phys.inventory[itemId];
    phys.itemCooldownTimer = 1.2;
    phys.useItemTimer = 0.48;
    phys.actionAnim = itemId === "bom_asap" ? "throw_item" : "use_item";

    if (itemId === "ramuan_cahaya") {
      const gain = Math.round(60 * (armor.healMult || 1.0));
      player.hp = Math.min(player.maxHp, player.hp + gain);
      this.broadcast("combat_event", {
        type: "item_used",
        itemId,
        playerName: player.name,
        text: `${player.name} meminum Ramuan Cahaya (+${gain} HP)`,
        x: player.x,
        y: player.y + 0.9,
        z: player.z,
      });
    } else if (itemId === "kristal_sinergi") {
      this.state.teamEnergy = Math.min(100, this.state.teamEnergy + 60);
      this.state.players.forEach((ally) => {
        if (!ally.downed) ally.hp = Math.min(ally.maxHp, ally.hp + 20);
      });
      this.broadcast("combat_event", {
        type: "item_used",
        itemId,
        playerName: player.name,
        text: `${player.name} mengaktifkan Kristal Sinergi (+60% Jurus & +20 HP Tim!)`,
        x: player.x,
        y: player.y + 0.9,
        z: player.z,
      });
    } else if (itemId === "bom_asap") {
      this.state.enemies.forEach((en, eid) => {
        const act = this.enemyActors.get(eid);
        if (!act || act.dying) return;
        const dx = en.x - player.x;
        const dz = en.z - player.z;
        if (Math.hypot(dx, dz) <= 6.2) {
          act.stunTimer = Math.max(act.stunTimer, 2.8);
          this.applyDamageToEnemy(eid, 45, dx || 0.2, dz || 1, 4.2, sessionId, 2);
        }
      });
      this.broadcast("combat_event", {
        type: "smoke_bomb",
        playerName: player.name,
        x: player.x,
        y: player.y + 0.6,
        z: player.z,
      });
    } else if (itemId === "perisai_surya") {
      this.state.players.forEach((ally, allyId) => {
        if (ally.downed) return;
        if (Math.hypot(ally.x - player.x, ally.z - player.z) <= 8.5) {
          const aPhys = this.bodies.get(allyId);
          if (aPhys) aPhys.shieldBuffTimer = 5.0;
          ally.shieldBuffTimer = 5;
        }
      });
      this.broadcast("combat_event", {
        type: "shield_buff",
        playerName: player.name,
        x: player.x,
        y: player.y + 0.5,
        z: player.z,
      });
    }
    return true;
  }

  pickAvailableRole(requested) {
    const takenByHuman = new Set();
    this.state.players.forEach((p) => {
      if (!p.isBot) takenByHuman.add(p.role);
    });
    const req = normalizeRole(requested);
    if (VALID_ROLES.includes(req) && !takenByHuman.has(req)) return req;
    for (const r of VALID_ROLES) {
      if (!takenByHuman.has(r)) return r;
    }
    return "kakak";
  }

  spawnCompanionBot(role, nearPos) {
    const botId = `bot_${role}`;
    if (this.state.players.has(botId)) return;
    const hero = getHeroSpec(role);
    const chosenWeapon = getWeaponSpec(role, hero.defaultWeapon);
    const chosenArmorId = hero.defaultArmor;
    const appSpec = getAppearanceSpec(role, hero.defaultAppearance);
    const maxHp = this.computePlayerMaxHp(role, chosenArmorId);

    const offsets = { ayah: [-2.0, 0.8], ibu: [-0.8, 1.8], anak: [0.8, 1.8], kakak: [2.0, 0.8] };
    const off = offsets[role] || [1.5, 1.5];
    const sx = Math.min(HALL_BOUNDS.maxX - 1, Math.max(HALL_BOUNDS.minX + 1, nearPos.x + off[0]));
    const sy = nearPos.y;
    const sz = Math.min(HALL_BOUNDS.maxZ - 1, Math.max(HALL_BOUNDS.minZ + 1, nearPos.z + off[1]));

    const player = new PlayerState();
    player.id = botId;
    player.name = `${hero.label} (AI)`;
    player.role = role;
    player.isBot = true;
    player.appearanceId = appSpec.id;
    player.weaponId = chosenWeapon.id;
    player.armorId = chosenArmorId;
    player.activeItemId = "ramuan_cahaya";
    player.itemCharges = 2;
    player.x = sx;
    player.y = sy;
    player.z = sz;
    player.yaw = Math.PI;
    player.grounded = true;
    player.anim = "idle";
    player.hp = maxHp;
    player.maxHp = maxHp;
    player.level = 1;
    player.xp = 0;
    this.state.players.set(botId, player);

    const centerY = sy + MOVE_CONFIG.capsuleHalfHeight + MOVE_CONFIG.capsuleRadius;
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(sx, centerY, sz)
    );
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(
        MOVE_CONFIG.capsuleHalfHeight,
        MOVE_CONFIG.capsuleRadius
      ).setCollisionGroups((0x0002 << 16) | 0x0001),
      body
    );
    const controller = this.world.createCharacterController(0.08);
    controller.setUp({ x: 0, y: 1, z: 0 });
    controller.setMaxSlopeClimbAngle((55 * Math.PI) / 180);
    controller.setMinSlopeSlideAngle((62 * Math.PI) / 180);
    controller.enableAutostep(0.5, 0.25, true);
    controller.enableSnapToGround(0.4);

    this.bodies.set(botId, {
      client: null,
      email: null,
      isBot: true,
      botAttackCd: 0.8,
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
      useItemTimer: 0,
      itemCooldownTimer: 0,
      healCooldownTimer: 0,
      shieldBuffTimer: 0,
      actionAnim: "",
      inventory: { ramuan_cahaya: 2 },
      standupTimer: 0,
      movePropMode: "",
      movePropTimer: 0,
      pushNoticeCooldown: 0,
    });
    this.inputs.set(botId, {
      mx: 0,
      mz: 0,
      run: false,
      revive: false,
      grab: false,
      jumpQueued: false,
      attackQueued: false,
      coopQueued: false,
      interactQueued: false,
    });
  }

  removeActorById(id) {
    const phys = this.bodies.get(id);
    if (phys) {
      this.world.removeCharacterController(phys.controller);
      this.world.removeRigidBody(phys.body);
      this.bodies.delete(id);
    }
    this.inputs.delete(id);
    this.state.players.delete(id);
  }

  syncCompanions() {
    if (!this.autoCompanionsEnabled) return;
    const humanRoles = new Set();
    let leaderPos = null;
    this.state.players.forEach((p) => {
      if (!p.isBot) {
        humanRoles.add(p.role);
        if (!leaderPos) leaderPos = { x: p.x, y: p.y, z: p.z };
      }
    });

    if (humanRoles.size === 0) {
      for (const r of CORE_ROLES) this.removeActorById(`bot_${r}`);
      return;
    }

    for (const r of CORE_ROLES) {
      const botId = `bot_${r}`;
      if (humanRoles.has(r)) {
        if (this.state.players.has(botId)) this.removeActorById(botId);
      } else if (!this.state.players.has(botId)) {
        this.spawnCompanionBot(r, leaderPos);
      }
    }
  }

  stepCompanions(clampedDt) {
    if (!this.autoCompanionsEnabled) return;
    let leader = null;
    this.state.players.forEach((p) => {
      if (!p.isBot && !p.downed && !leader) leader = p;
    });
    if (!leader) {
      this.state.players.forEach((p) => {
        if (!p.isBot && !leader) leader = p;
      });
    }
    if (!leader) return;

    const footOffset = MOVE_CONFIG.capsuleHalfHeight + MOVE_CONFIG.capsuleRadius;
    const offsets = { ayah: [-2.0, 0.8], ibu: [-0.9, 1.9], anak: [0.9, 1.9], kakak: [2.0, 0.8] };

    this.state.players.forEach((bot, botId) => {
      if (!bot.isBot || bot.downed) return;
      const phys = this.bodies.get(botId);
      const inp = this.inputs.get(botId);
      if (!phys || !inp) return;

      inp.mx = 0;
      inp.mz = 0;
      inp.run = false;
      inp.revive = false;
      inp.grab = false;
      if (phys.botAttackCd > 0) phys.botAttackCd = Math.max(0, phys.botAttackCd - clampedDt);

      // Warp beside leader if leader fast-traveled or crossed far away!
      const distLeader = Math.hypot(leader.x - bot.x, leader.z - bot.z);
      if (distLeader > 14.5 || Math.abs(leader.y - bot.y) > 3.2) {
        const off = offsets[bot.role] || [1.4, 1.4];
        const nx = Math.min(HALL_BOUNDS.maxX - 1, Math.max(HALL_BOUNDS.minX + 1, leader.x + off[0]));
        const nz = Math.min(HALL_BOUNDS.maxZ - 1, Math.max(HALL_BOUNDS.minZ + 1, leader.z + off[1]));
        setKinematicPos(phys.body, nx, leader.y + footOffset, nz);
        bot.x = nx;
        bot.y = leader.y;
        bot.z = nz;
        return;
      }

      // 1. Ibu (Tabib AI) auto-heals whenever any ally within 7.5m drops below 72% HP!
      if (bot.role === "ibu" && phys.healCooldownTimer <= 0) {
        let needHeal = false;
        this.state.players.forEach((ally) => {
          if (Math.hypot(ally.x - bot.x, ally.z - bot.z) <= 7.5) {
            if (ally.downed || ally.hp < ally.maxHp * 0.72) needHeal = true;
          }
        });
        if (needHeal) {
          this.tryTriggerHealSkill(botId);
          return;
        }
      }

      // 2. Auto-revive any downed ally within 10m!
      let downedTarget = null;
      this.state.players.forEach((ally) => {
        if (ally.downed && !downedTarget && Math.hypot(ally.x - bot.x, ally.z - bot.z) <= 10.0) {
          downedTarget = ally;
        }
      });
      if (downedTarget) {
        const dx = downedTarget.x - bot.x;
        const dz = downedTarget.z - bot.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d > 1.35) {
          inp.mx = dx / d;
          inp.mz = dz / d;
          inp.run = true;
        } else {
          inp.revive = true;
        }
        return;
      }

      // 3. Assist fighting nearby enemies near leader
      let nearEnemy = null;
      let bestEd = 9.5;
      this.state.enemies.forEach((en, eid) => {
        const act = this.enemyActors.get(eid);
        if (!act || act.dying) return;
        const d = Math.hypot(en.x - leader.x, en.z - leader.z);
        if (d < bestEd && Math.abs(en.y - bot.y) < 2.2) {
          bestEd = d;
          nearEnemy = en;
        }
      });
      if (nearEnemy) {
        const dx = nearEnemy.x - bot.x;
        const dz = nearEnemy.z - bot.z;
        const d = Math.hypot(dx, dz) || 1;
        const desiredRange = bot.role === "ayah" ? 1.9 : 4.8;
        if (d > desiredRange) {
          inp.mx = dx / d;
          inp.mz = dz / d;
          inp.run = d > 4.2;
        } else if (phys.botAttackCd <= 0) {
          bot.yaw = Math.atan2(dx, dz);
          inp.attackQueued = true;
          phys.botAttackCd = 0.95;
        }
        return;
      }

      // 4. Follow leader smoothly in formation
      const off = offsets[bot.role] || [1.4, 1.4];
      const tx = leader.x + off[0];
      const tz = leader.z + off[1];
      const dx = tx - bot.x;
      const dz = tz - bot.z;
      const d = Math.hypot(dx, dz);
      if (d > 1.25) {
        inp.mx = dx / d;
        inp.mz = dz / d;
        inp.run = d > 3.6;
      }
    });
  }

  onJoin(client, options) {
    let accountProfile = null;
    if (options?.authToken) {
      const tokenPayload = verifyToken(String(options.authToken));
      if (tokenPayload?.kind === "player" && tokenPayload.email) {
        accountProfile = store.getUserProfile(tokenPayload.email);
      }
    }

    const role = this.pickAvailableRole(options?.role || accountProfile?.preferredRole);
    const rawName = String(options?.name || accountProfile?.name || "").trim().slice(0, 18);
    const name = rawName || DEFAULT_NAMES[role] || "Petualang";
    const pz = this.state.puzzle;
    const baseSpawn = SPAWN_POINTS[role] || SPAWN_POINTS.ayah;
    // Spawn near latest unlocked chapter checkpoint when resuming a saved room!
    let spawn = baseSpawn;
    if (!this.isEphemeralTestRoom && pz.chapter >= 4) {
      spawn = { x: baseSpawn.x, y: 4.15, z: -28.0, yaw: Math.PI };
    } else if (!this.isEphemeralTestRoom && pz.chapter >= 2) {
      spawn = { x: baseSpawn.x, y: 0.15, z: 6.5, yaw: Math.PI };
    }
    const hero = getHeroSpec(role);
    const chosenAppearance = getAppearanceSpec(
      role,
      options?.appearanceId || accountProfile?.preferredAppearance || hero.defaultAppearance
    );
    const chosenWeapon = getWeaponSpec(
      role,
      options?.weaponId || accountProfile?.preferredWeapon || hero.defaultWeapon
    );
    const chosenArmorId = ARMOR_SETS[options?.armorId]
      ? options.armorId
      : ARMOR_SETS[accountProfile?.preferredArmor]
      ? accountProfile.preferredArmor
      : hero.defaultArmor;
    const chosenItemId = CONSUMABLE_ITEMS[options?.activeItemId]
      ? options.activeItemId
      : CONSUMABLE_ITEMS[accountProfile?.preferredItem]
      ? accountProfile.preferredItem
      : "ramuan_cahaya";

    const inventory = {};
    for (const [k, spec] of Object.entries(CONSUMABLE_ITEMS)) {
      inventory[k] = spec.initialCharges;
    }

    // Hydrate room shared family progression from joining account if higher
    if (accountProfile) {
      if ((accountProfile.xp || 0) > this.state.familyXp) {
        this.state.familyXp = accountProfile.xp;
      }
      if ((accountProfile.lightShards || 0) > this.state.lightShards) {
        this.state.lightShards = accountProfile.lightShards;
      }
      if (Array.isArray(accountProfile.achievements)) {
        accountProfile.achievements.forEach((a) => this.familyAchievements.add(a));
      }
      if (Array.isArray(accountProfile.unlockedCosmetics)) {
        accountProfile.unlockedCosmetics.forEach((c) => this.familyCosmetics.add(c));
      }
      if (accountProfile.weaponUpgrades && typeof accountProfile.weaponUpgrades === "object") {
        for (const [k, v] of Object.entries(accountProfile.weaponUpgrades)) {
          this.weaponUpgrades[k] = Math.max(this.weaponUpgrades[k] || 0, Number(v) || 0);
        }
      }
      if (accountProfile.armorUpgrades && typeof accountProfile.armorUpgrades === "object") {
        for (const [k, v] of Object.entries(accountProfile.armorUpgrades)) {
          this.armorUpgrades[k] = Math.max(this.armorUpgrades[k] || 0, Number(v) || 0);
        }
      }
    }

    const slotSkills = Array.isArray(this.unlockedSkillsByRole?.[role])
      ? this.unlockedSkillsByRole[role]
      : [];
    const unlockedSkills = Array.from(
      new Set(
        [
          ...slotSkills,
          ...(Array.isArray(accountProfile?.unlockedSkills) ? accountProfile.unlockedSkills : []),
        ].filter((id) => getSkillTreeForRole(role).some((s) => s.id === id))
      )
    );
    const armorUp = this.armorUpgrades[chosenArmorId] || 0;
    const weaponUp = this.weaponUpgrades[chosenWeapon.id] || 0;
    const famInfo = getLevelInfoFromXp(this.state.familyXp);
    this.state.familyLevel = famInfo.level;
    this.state.achievementsJson = JSON.stringify(Array.from(this.familyAchievements));
    this.state.unlockedCosmeticsJson = JSON.stringify(Array.from(this.familyCosmetics));

    const maxHp = this.computePlayerMaxHp(role, chosenArmorId, armorUp, unlockedSkills);

    const player = new PlayerState();
    player.id = client.sessionId;
    player.name = name;
    player.role = role;
    player.isBot = false;
    player.appearanceId =
      this.loadedFamilySlot?.preferredAppearances?.[role] || chosenAppearance.id;
    player.weaponId =
      this.loadedFamilySlot?.preferredWeapons?.[role] || chosenWeapon.id;
    player.armorId =
      this.loadedFamilySlot?.preferredArmors?.[role] || chosenArmorId;
    player.headAccId = String(options?.headAccId || "none").slice(0, 32);
    player.backAccId = String(options?.backAccId || "none").slice(0, 32);
    if (options?.cosmeticAuraId) {
      player.cosmeticAuraId = String(options.cosmeticAuraId).slice(0, 32);
    }
    player.cosmeticAuraId = this.familyCosmetics.has(
      this.loadedFamilySlot?.preferredCosmeticAuras?.[role] || accountProfile?.cosmeticAuraId
    )
      ? this.loadedFamilySlot?.preferredCosmeticAuras?.[role] || accountProfile?.cosmeticAuraId
      : "aura_default";
    player.weaponUpgrade = weaponUp;
    player.armorUpgrade = armorUp;
    player.unlockedSkillsJson = JSON.stringify(unlockedSkills);
    player.skillPoints = Math.max(0, famInfo.level - unlockedSkills.length);
    player.activeItemId = chosenItemId;
    player.itemCharges = inventory[chosenItemId];
    player.x = spawn.x;
    player.y = spawn.y;
    player.z = spawn.z;
    player.yaw = spawn.yaw;
    player.grounded = true;
    player.anim = "idle";
    player.hp = maxHp;
    player.maxHp = maxHp;
    player.level = famInfo.level;
    player.xp = famInfo.xp;
    this.state.players.set(client.sessionId, player);

    const centerY = spawn.y + MOVE_CONFIG.capsuleHalfHeight + MOVE_CONFIG.capsuleRadius;
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x, centerY, spawn.z)
    );
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(
        MOVE_CONFIG.capsuleHalfHeight,
        MOVE_CONFIG.capsuleRadius
      ).setCollisionGroups((0x0002 << 16) | 0x0001),
      body
    );

    const controller = this.world.createCharacterController(0.08);
    controller.setUp({ x: 0, y: 1, z: 0 });
    controller.setMaxSlopeClimbAngle((55 * Math.PI) / 180);
    controller.setMinSlopeSlideAngle((62 * Math.PI) / 180);
    controller.enableAutostep(0.5, 0.25, true);
    controller.enableSnapToGround(0.4);
    controller.setApplyImpulsesToDynamicBodies(true);

    this.bodies.set(client.sessionId, {
      client,
      email: accountProfile?.email || null,
      unlockedSkills,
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
      useItemTimer: 0,
      itemCooldownTimer: 0,
      healCooldownTimer: 0,
      shieldBuffTimer: 0,
      actionAnim: "",
      inventory,
      standupTimer: 0,
      movePropMode: "", // "" | "push" | "pull"
      movePropTimer: 0,
      pushNoticeCooldown: 0,
    });

    this.inputs.set(client.sessionId, {
      mx: 0,
      mz: 0,
      run: false,
      revive: false,
      grab: false,
      jumpQueued: false,
      attackQueued: false,
      coopQueued: false,
      interactQueued: false,
    });

    // Replace matching AI bot & auto-fill any remaining empty roles!
    this.syncCompanions();
  }

  onLeave(client) {
    this.removeActorById(client.sessionId);
    this.syncCompanions();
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
      ttl: 2.8,
    });
  }

  applyDamageToEnemy(enemyId, dmg, knockDirX, knockDirZ, knockSpeed, attackerId, comboStep = 1) {
    const st = this.state.enemies.get(enemyId);
    const actor = this.enemyActors.get(enemyId);
    if (!st || !actor || actor.dying) return false;

    const pz = this.state.puzzle;
    let finalDmg = dmg;
    if (actor.kind === "boss" && pz.bossShield) {
      actor.shieldHits = (actor.shieldHits || 0) + 1;
      if (dmg >= 70 || actor.shieldHits >= 6) {
        // Jurus Gabungan or sustained teamwork shatters the Boss Shadow Shield!
        pz.bossShield = false;
        actor.stunTimer = 2.2;
        this.broadcast("combat_event", {
          type: "boss_shield_break",
          x: st.x,
          y: st.y + 1.4,
          z: st.z,
        });
      } else {
        finalDmg = Math.max(6, Math.round(dmg * 0.4));
      }
    }

    st.hp = Math.max(0, st.hp - finalDmg);
    if (actor.kind === "boss") {
      pz.bossHp = st.hp;
      // Trigger Phase 2 at 50% HP!
      if (pz.bossPhase === 1 && st.hp > 0 && st.hp <= Math.round(st.maxHp * 0.5)) {
        pz.bossPhase = 2;
        pz.bossShield = true;
        actor.shieldHits = 0;
        this.spawnEnemy("minion", -4.2, 4.15, -49.0, 0);
        this.spawnEnemy("minion", 4.2, 4.15, -49.0, 0);
        this.broadcast("combat_event", {
          type: "boss_phase2",
          x: st.x,
          y: st.y + 1.5,
          z: st.z,
        });
      }
    }

    actor.hitstopTimer = 0.055;
    actor.hitTimer = actor.kind === "boss" ? 0.14 : 0.26;
    if (actor.kind !== "boss") actor.attackTimer = 0;
    const kScale = actor.kind === "boss" ? 0.25 : 1.0;
    const kLen = Math.hypot(knockDirX, knockDirZ) || 1;
    actor.knockVx = (knockDirX / kLen) * knockSpeed * kScale;
    actor.knockVz = (knockDirZ / kLen) * knockSpeed * kScale;

    this.state.teamEnergy = Math.min(100, this.state.teamEnergy + 15);

    this.broadcast("combat_event", {
      type: "hit",
      x: st.x,
      y: st.y + 1.05,
      z: st.z,
      dmg: finalDmg,
      comboStep,
      attackerId,
      targetId: enemyId,
    });

    if (st.hp <= 0) {
      actor.dying = true;
      actor.deathTimer = actor.kind === "boss" ? 1.1 : 0.65;
      st.anim = "death";
      this.state.enemiesDefeated += 1;
      if (this.state.waveRemaining > 0) this.state.waveRemaining -= 1;

      // Award Shared Family XP & Light Shards on every defeated enemy (all family members level up together!)
      if (actor.kind === "boss") {
        this.awardFamilyXpAndShards(160, 50, "Bos Dikalahkan!", "ach_boss");
      } else {
        this.awardFamilyXpAndShards(18, 10, "Musuh Kalah", "ach_combat");
      }
      if (!pz.sideWavesCleared && this.state.enemiesDefeated >= 4) {
        pz.sideWavesCleared = true;
        this.awardFamilyXpAndShards(35, 15, "Misi Sampingan: Penjaga Pelataran Selesai!");
      }

      // Spawn next queued enemy immediately while staying <= MAX_ACTIVE_ENEMIES (6)!
      this.drainWaveQueue();

      // Auto-advance Wave 1 (4) -> Wave 2 (6) -> Wave 3 (8) -> Wave 4 (Bos & Anak Buah)!
      if (
        this.state.arenaMode &&
        actor.kind !== "boss" &&
        this.waveQueue.length === 0 &&
        this.getAliveEnemyCount() === 0 &&
        this.state.wave < 4
      ) {
        const nextWave = this.state.wave + 1;
        setTimeout(() => {
          if (this.state.players.size > 0 && this.state.arenaMode && this.state.wave === nextWave - 1) {
            this.startCombatWave(nextWave, this.arenaZone || "courtyard");
          }
        }, 1200);
      }

      // Every 2 defeated enemies refills +1 Ramuan Cahaya for the party!
      if (this.state.enemiesDefeated % 2 === 0) {
        this.bodies.forEach((pPhys, pid) => {
          const pl = this.state.players.get(pid);
          const cur = pPhys.inventory.ramuan_cahaya ?? 0;
          if (pl && cur < CONSUMABLE_ITEMS.ramuan_cahaya.maxCharges) {
            pPhys.inventory.ramuan_cahaya = cur + 1;
            if (pl.activeItemId === "ramuan_cahaya") {
              pl.itemCharges = pPhys.inventory.ramuan_cahaya;
            }
          }
        });
      }

      if (actor.kind === "boss") {
        pz.bossActive = false;
        pz.bossShield = false;
        pz.bossDefeated = true;
        // Dissolve remaining minions into smoke & reward all accounts!
        this.enemyActors.forEach((otherAct, oid) => {
          if (oid !== enemyId && !otherAct.dying) {
            otherAct.dying = true;
            otherAct.deathTimer = 0.3;
          }
        });
        this.bodies.forEach((phys) => {
          if (phys.email) store.updateUserProgress(phys.email, { bossDefeated: true });
        });
        this.persistProgressAndReward(150);
        this.broadcast("combat_event", {
          type: "boss_victory",
          x: st.x,
          y: st.y + 1.2,
          z: st.z,
        });
      }
    } else {
      st.anim = "hit";
    }
    return true;
  }

  applyDamageToPlayer(sessionId, dmg) {
    const player = this.state.players.get(sessionId);
    const phys = this.bodies.get(sessionId);
    if (!player || !phys || player.downed || phys.invulnTimer > 0) return false;

    // Preserve 999 debug instant-down for automated tests, otherwise apply Block (Tangkis) + Armor + Shield!
    let mitigated = dmg;
    const isBlocking = Boolean(player.blocking) && dmg < 500;
    if (dmg < 500) {
      const weapon = getWeaponSpec(player.role, player.weaponId);
      const armor = getArmorSpec(player.armorId);
      const defPct = Math.min(0.45, (weapon.defBonus || 0) + (armor.defBonus || 0));
      const shieldMult = phys.shieldBuffTimer > 0 ? 0.35 : 1.0;
      const blockMult = isBlocking ? 0.2 : 1.0; // Tangkis menahan 80% serangan!
      mitigated = Math.max(1, Math.round(dmg * (1 - defPct) * shieldMult * blockMult));
    }

    if (isBlocking) {
      this.state.teamEnergy = Math.min(100, this.state.teamEnergy + 12);
      phys.invulnTimer = 0.45;
      player.hp = Math.max(0, player.hp - mitigated);
      this.broadcast("combat_event", {
        type: "block_hit",
        targetId: sessionId,
        dmg: mitigated,
        x: player.x,
        y: player.y + 1.05,
        z: player.z,
      });
      return true;
    }

    player.hp = Math.max(0, player.hp - mitigated);
    phys.invulnTimer = 0.65;
    phys.attackTimer = 0;
    phys.queuedNextCombo = false;

    this.broadcast("combat_event", {
      type: "player_hit",
      x: player.x,
      y: player.y + 1.05,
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
      phys.hitTimer = 0.25;
      player.anim = "hit";
    }
    return true;
  }

  performPlayerStrike(sessionId, player, phys) {
    const weapon = getWeaponSpec(player.role, player.weaponId);
    const armor = getArmorSpec(player.armorId);
    const skillBonuses = computeSkillBonuses(player.role, phys.unlockedSkills || []);
    const upMult = getWeaponUpgradeMult(player.weaponUpgrade || 0);
    const idx = Math.min(Math.max(phys.comboStep - 1, 0), 2);
    const dmg = Math.round(
      (weapon.damage[idx] || 24) * (armor.dmgMult || 1.0) * upMult * skillBonuses.dmgMult
    );
    const knock = weapon.knockback[idx] || 3.0;

    let aimYaw = player.yaw;
    let bestDist = 5.2;
    this.state.enemies.forEach((en, eid) => {
      const act = this.enemyActors.get(eid);
      if (!act || act.dying) return;
      const dx = en.x - player.x;
      const dz = en.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist < bestDist && Math.abs(en.y - player.y) < 2.2) {
        const toAngle = Math.atan2(dx, dz);
        if (Math.abs(normalizeAngle(toAngle - player.yaw)) < 1.5) {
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
      if (dist > weapon.range || Math.abs(en.y - player.y) > 2.0) return;
      const dot = dist < 0.75 ? 1 : (dx / dist) * fwdX + (dz / dist) * fwdZ;
      if (dot >= weapon.arcCos) {
        if (this.applyDamageToEnemy(eid, dmg, dx || fwdX, dz || fwdZ, knock, sessionId, phys.comboStep)) {
          hitAny = true;
        }
      }
    });

    if (weapon.energyBonus && hitAny) {
      this.state.teamEnergy = Math.min(100, this.state.teamEnergy + weapon.energyBonus);
    }

    if (weapon.projectile) {
      const pDmg = phys.comboStep === 3 ? dmg : Math.round(dmg * 0.85);
      this.spawnProjectile(
        weapon.projectile,
        player.x + fwdX * 0.7,
        player.y + 1.05,
        player.z + fwdZ * 0.7,
        fwdX,
        0,
        fwdZ,
        16.0,
        pDmg,
        sessionId
      );
    }

    if (hitAny) phys.hitstopTimer = 0.045;
  }

  tryTriggerCoopSkill(sessionId, player, phys) {
    if (this.state.teamEnergy < 100 || player.downed) return false;

    const partners = [];
    this.state.players.forEach((other, oid) => {
      if (oid === sessionId || other.downed) return;
      if (Math.hypot(other.x - player.x, other.z - player.z) <= 8.5) {
        partners.push({ id: oid, state: other });
      }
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
    phys.coopTimer = 0.55;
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
        pPhys.coopTimer = 0.55;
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
      if (Math.hypot(dx, dz) <= 8.5) {
        act.stunTimer = 1.5;
        this.applyDamageToEnemy(eid, 80, dx || 0.1, dz || 1, 7.2, sessionId, 3);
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

    const dM1 = Math.hypot(player.x - PUZZLE_POS.mirror1.x, player.z - PUZZLE_POS.mirror1.z);
    if (dM1 <= 2.4 && player.y < 2.0) {
      pz.mirror1Step = (pz.mirror1Step + 1) % 8;
      this.evaluateMirrorPuzzle();
      return;
    }

    const dM2 = Math.hypot(player.x - PUZZLE_POS.mirror2.x, player.z - PUZZLE_POS.mirror2.z);
    if (dM2 <= 2.4 && player.y < 2.0) {
      pz.mirror2Step = (pz.mirror2Step + 1) % 8;
      this.evaluateMirrorPuzzle();
      return;
    }

    const dKey = Math.hypot(
      player.x - PUZZLE_POS.keypadAltar.x,
      player.z - PUZZLE_POS.keypadAltar.z
    );
    if (dKey <= 4.8 && player.y > 2.5) {
      if (!pz.keypadSolved) {
        this.bodies.get(sessionId)?.client?.send("open_keypad", {
          bridgeSolved: pz.bridgeSolved,
          keypadSolved: pz.keypadSolved,
        });
      } else {
        this.startOrSendSealQuiz(sessionId);
      }
    }
  }

  evaluateMirrorPuzzle() {
    const pz = this.state.puzzle;
    const wasSolved = pz.mirrorSolved;
    // Notice! Light beam from Mirror 1 -> Mirror 2 ONLY passes when East Portcullis is open (Lever held or latched)!
    pz.mirrorSolved =
      pz.eastGateOpen &&
      pz.mirror1Step === PUZZLE_POS.mirror1.targetStep &&
      pz.mirror2Step === PUZZLE_POS.mirror2.targetStep;

    if (pz.mirrorSolved && !wasSolved) {
      this.broadcast("combat_event", {
        type: "puzzle_solved",
        puzzle: "mirror",
        text: "Sinar Cermin menembus ke Kristal Fokus! Gerbang Balkon Utara terbuka!",
      });
    }
  }

  // Unified Push AND Pull helper for both Heavy Stone Block & Wooden Drum!
  stepMovableProp(clampedDt, propOpts) {
    const {
      xKey,
      zKey,
      solvedKey,
      body,
      centerY,
      reach,
      plate,
      bounds,
      ayahOnly,
      solvedText,
    } = propOpts;
    const pz = this.state.puzzle;
    if (pz[solvedKey]) return;

    this.state.players.forEach((player, id) => {
      if (player.downed || player.y > 1.5) return;
      const phys = this.bodies.get(id);
      const inp = this.inputs.get(id);
      if (!phys || !inp) return;

      const dx = pz[xKey] - player.x;
      const dz = pz[zKey] - player.z;
      const dist = Math.hypot(dx, dz);
      const hasMove = Math.hypot(inp.mx, inp.mz) > 0.14;
      if (!hasMove) return;

      const inReach = Math.abs(dx) <= reach && Math.abs(dz) <= reach;
      if (!inReach) return;

      const dot = (dx / (dist || 1)) * inp.mx + (dz / (dist || 1)) * inp.mz;
      const isPushing = dot > 0.28;
      const isPulling = inp.grab && dot < -0.15 && dist <= reach + 0.35;

      if (!isPushing && !isPulling) return;

      if (ayahOnly && !getHeroSpec(player.role).canPushBlock) {
        if (phys.pushNoticeCooldown <= 0) {
          phys.pushNoticeCooldown = 2.5;
          phys.client?.send("puzzle_notice", {
            text: "Balok batu ini khusus kekuatan Ayah (Ksatria) atau Paman (Barbarian)! Kamu bisa menggeser Drum Kayu.",
          });
        }
        return;
      }

      let moveX = 0;
      let moveZ = 0;
      if (isPulling) {
        // Pull smoothly in exact movement vector so blocks/drums easily pull out of any wall or corner!
        moveX = inp.mx * MOVE_CONFIG.pushSpeed * clampedDt;
        moveZ = inp.mz * MOVE_CONFIG.pushSpeed * clampedDt;
        player.yaw = Math.atan2(dx, dz); // Keep facing the block/drum while pulling backward!
      } else if (Math.abs(inp.mx) > Math.abs(inp.mz)) {
        moveX = Math.sign(inp.mx) * MOVE_CONFIG.pushSpeed * clampedDt;
      } else {
        moveZ = Math.sign(inp.mz) * MOVE_CONFIG.pushSpeed * clampedDt;
      }

      let nextPropX = Math.min(bounds.maxX, Math.max(bounds.minX, pz[xKey] + moveX));
      let nextPropZ = Math.min(bounds.maxZ, Math.max(bounds.minZ, pz[zKey] + moveZ));

      if (isPulling) {
        // Keep safe clearance so pulled block/drum never overlaps the pulling player's capsule!
        const minGap = reach - 0.18;
        const pDx = nextPropX - player.x;
        const pDz = nextPropZ - player.z;
        const pDist = Math.hypot(pDx, pDz) || 0.001;
        if (pDist < minGap) {
          nextPropX = player.x + (pDx / pDist) * minGap;
          nextPropZ = player.z + (pDz / pDist) * minGap;
        }
      }

      pz[xKey] = nextPropX;
      pz[zKey] = nextPropZ;
      setKinematicPos(body, pz[xKey], centerY, pz[zKey]);

      phys.movePropMode = isPulling ? "pull" : "push";
      phys.movePropTimer = 0.22;
      player.anim = phys.movePropMode;

      if (Math.hypot(pz[xKey] - plate.x, pz[zKey] - plate.z) <= plate.radius) {
        pz[xKey] = plate.x;
        pz[zKey] = plate.z;
        setKinematicPos(body, pz[xKey], centerY, pz[zKey]);
        if (solvedKey === "blockSolved" && !this.isEphemeralTestRoom && pz.blockFace !== TARGET_BLOCK_FACE) {
          if (phys.pushNoticeCooldown <= 0) {
            phys.pushNoticeCooldown = 2.2;
            const face = RUNE_FACES[pz.blockFace || 0];
            phys.client?.send("puzzle_notice", {
              text: `Balok sudah di Pelat Kiri (Sisi atas: ${face.symbol} ${face.name}). Tekan [Balik Balok 90°] sampai ☀ SURYA menghadap atas!`,
            });
          }
        } else {
          if (solvedKey === "blockSolved") pz.blockFace = TARGET_BLOCK_FACE;
          pz[solvedKey] = true;
          this.broadcast("combat_event", {
            type: "puzzle_solved",
            puzzle: solvedKey,
            text: solvedText,
          });
        }
      }
    });
  }

  stepPuzzles(clampedDt) {
    const pz = this.state.puzzle;

    this.state.players.forEach((_p, id) => {
      const phys = this.bodies.get(id);
      if (phys && phys.pushNoticeCooldown > 0) {
        phys.pushNoticeCooldown = Math.max(0, phys.pushNoticeCooldown - clampedDt);
      }
    });

    // --- ZONA 1: Courtyard Heavy Block (Ayah) + Rolling Drum (Anyone) ---
    this.stepMovableProp(clampedDt, {
      xKey: "blockX",
      zKey: "blockZ",
      solvedKey: "blockSolved",
      body: this.blockBody,
      centerY: 0.92,
      reach: 1.68,
      plate: PUZZLE_POS.blockPlate,
      bounds: { minX: -10.4, maxX: -1.5, minZ: 11.6, maxZ: 26.2 },
      ayahOnly: this.state.players.size > 1,
      solvedText: "Balok Batu mengunci Pelat Kiri Halaman!",
    });

    this.stepMovableProp(clampedDt, {
      xKey: "drumX",
      zKey: "drumZ",
      solvedKey: "drumSolved",
      body: this.drumBody,
      centerY: 0.85,
      reach: 1.52,
      plate: PUZZLE_POS.drumPlate,
      bounds: { minX: 1.5, maxX: 10.4, minZ: 11.6, maxZ: 26.2 },
      ayahOnly: false,
      solvedText: "Drum Kayu mengunci Pelat Kanan Halaman!",
    });

    if (pz.blockSolved && pz.drumSolved && !pz.courtyardGateOpen) {
      pz.courtyardGateOpen = true;
      setKinematicPos(this.courtyardGateBody, 0, -5.0, PUZZLE_POS.courtyardGateCollider.cz);
      if (!this.hallWaveSpawned) {
        this.hallWaveSpawned = true;
        this.spawnZoneEnemies("hall");
      }
      this.persistProgressAndReward(35);
      this.broadcast("combat_event", {
        type: "puzzle_solved",
        puzzle: "courtyard_gate",
        text: "Bab 1 Selesai! Gerbang Utama Aula Pilar Terbuka!",
      });
    }

    // --- ZONA 2: Hold Lever so Light Beam passes East Portcullis -> Mirror 2 ---
    let anyoneHoldingLever = false;
    this.state.players.forEach((player) => {
      if (player.downed || player.y > 1.8) return;
      if (
        Math.hypot(player.x - PUZZLE_POS.lever.x, player.z - PUZZLE_POS.lever.z) <=
        PUZZLE_POS.lever.radius
      ) {
        anyoneHoldingLever = true;
      }

      if (!pz.leverLatched && (pz.leverHeld || pz.eastGateOpen)) {
        if (
          Math.hypot(
            player.x - PUZZLE_POS.eastLatchPlate.x,
            player.z - PUZZLE_POS.eastLatchPlate.z
          ) <= PUZZLE_POS.eastLatchPlate.radius
        ) {
          pz.leverLatched = true;
          this.broadcast("combat_event", {
            type: "puzzle_solved",
            puzzle: "lever",
            text: "Pengait Cahaya Terkunci! Jalur Sinar Timur terbuka permanen!",
          });
        }
      }
    });

    pz.leverHeld = anyoneHoldingLever;
    if (anyoneHoldingLever && this.state.players.size <= 1) {
      pz.leverLatched = true;
    }
    const shouldEastOpen = pz.leverHeld || pz.leverLatched;
    if (shouldEastOpen !== pz.eastGateOpen) {
      pz.eastGateOpen = shouldEastOpen;
      const eg = PUZZLE_POS.eastGateCollider;
      setKinematicPos(this.eastGateBody, eg.cx, shouldEastOpen ? -4.5 : eg.cy, eg.cz);
      this.evaluateMirrorPuzzle();
    }

    if (pz.mirrorSolved && !pz.northGateOpen) {
      pz.northGateOpen = true;
      const ng = PUZZLE_POS.northGateCollider;
      setKinematicPos(this.northGateBody, ng.cx, -5.0, ng.cz);
      this.persistProgressAndReward(40);
    }

    // --- ZONA 3 & 4: Shadow Bridge & Sanctuary Twin Plates ---
    let leftPlate = false;
    let rightPlate = false;
    const footOffset = MOVE_CONFIG.capsuleHalfHeight + MOVE_CONFIG.capsuleRadius;

    this.state.players.forEach((player, id) => {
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
            text: "Terpeleset ke kabut jurang! Minta Anak (Dunia Bayang) memandu jalurnya.",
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

    if (this.state.players.size <= 1) {
      if (leftPlate) pz.altarLeftOccupied = true;
      if (rightPlate) pz.altarRightOccupied = true;
      leftPlate = pz.altarLeftOccupied;
      rightPlate = pz.altarRightOccupied;
    } else {
      pz.altarLeftOccupied = leftPlate;
      pz.altarRightOccupied = rightPlate;
    }
    if (leftPlate && rightPlate && !pz.bridgeSolved) {
      pz.bridgeSolved = true;
      if (!this.sanctuaryWaveSpawned) {
        this.sanctuaryWaveSpawned = true;
        this.spawnZoneEnemies("sanctuary");
      }
      this.persistProgressAndReward(40);
      this.broadcast("combat_event", {
        type: "puzzle_solved",
        puzzle: "bridge",
        text: "Bab 3 Selesai! Pelataran Segel Utara Aktif!",
      });
    }

    // Secret East Relic Chest (+25 Max HP & +40 XP for whole family!)
    if (!pz.secretRelicFound) {
      this.state.players.forEach((p) => {
        if (
          !p.downed &&
          p.y < 1.8 &&
          Math.hypot(p.x - PUZZLE_POS.secretRelic.x, p.z - PUZZLE_POS.secretRelic.z) <=
            PUZZLE_POS.secretRelic.radius
        ) {
          pz.secretRelicFound = true;
          this.state.players.forEach((ally) => {
            ally.maxHp += 25;
            ally.hp = Math.min(ally.maxHp, ally.hp + 45);
          });
          this.persistProgressAndReward(40);
          this.broadcast("combat_event", {
            type: "puzzle_solved",
            puzzle: "secret_relic",
            text: "Relik Rahasia Ditemukan! Nyawa Maksimal Tim +25!",
          });
        }
      });
    }

    // Trigger Boss Encounter when entering Zona 6 Singgasana Bos (z < -40.2)
    if (pz.bossDoorOpen && !pz.bossDefeated && !this.bossSpawned) {
      this.state.players.forEach((p) => {
        if (!p.downed && p.z < -40.2) {
          this.spawnBossEncounter();
        }
      });
    }

    // Anak or Bunda's Dunia Bayang aura shatters Boss Phase 2 Shadow Shield when close!
    if (pz.bossActive && pz.bossShield && this.bossEnemyId) {
      const bossSt = this.state.enemies.get(this.bossEnemyId);
      const bossAct = this.enemyActors.get(this.bossEnemyId);
      if (bossSt && bossAct) {
        this.state.players.forEach((p) => {
          if (
            !p.downed &&
            getHeroSpec(p.role).canShadow &&
            p.inShadow &&
            Math.hypot(p.x - bossSt.x, p.z - bossSt.z) <= 6.5
          ) {
            pz.bossShield = false;
            bossAct.stunTimer = 2.4;
            this.broadcast("combat_event", {
              type: "boss_shield_break",
              x: bossSt.x,
              y: bossSt.y + 1.4,
              z: bossSt.z,
            });
          }
        });
      }
    }
  }

  stepPlayers(clampedDt) {
    stepTacticalBattleSystem(this, clampedDt);
    stepMiniGame(this, clampedDt);
    let livingCount = 0;
    let totalCount = 0;

    this.state.players.forEach((player, sessionId) => {
      totalCount++;
      const phys = this.bodies.get(sessionId);
      const inp = this.inputs.get(sessionId);
      if (!phys || !inp) return;

      if (phys.invulnTimer > 0) phys.invulnTimer = Math.max(0, phys.invulnTimer - clampedDt);
      if (phys.movePropTimer > 0) phys.movePropTimer = Math.max(0, phys.movePropTimer - clampedDt);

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
          { x: phys.vx * clampedDt, y: phys.vy * clampedDt, z: phys.vz * clampedDt },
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
      if (phys.useItemTimer > 0) phys.useItemTimer = Math.max(0, phys.useItemTimer - clampedDt);
      if (phys.itemCooldownTimer > 0) phys.itemCooldownTimer = Math.max(0, phys.itemCooldownTimer - clampedDt);
      if (phys.healCooldownTimer > 0) {
        phys.healCooldownTimer = Math.max(0, phys.healCooldownTimer - clampedDt);
        player.healCooldown = Math.ceil(phys.healCooldownTimer);
      }
      if (phys.shieldBuffTimer > 0) {
        phys.shieldBuffTimer = Math.max(0, phys.shieldBuffTimer - clampedDt);
        player.shieldBuffTimer = Math.ceil(phys.shieldBuffTimer);
      }

      if (inp.interactQueued) {
        inp.interactQueued = false;
        this.handlePlayerInteractPress(sessionId, player);
      }

      if (inp.coopQueued) {
        inp.coopQueued = false;
        this.tryTriggerCoopSkill(sessionId, player, phys);
      }

      // Fluid Full-Followthrough 3-Hit Action Combo (with Steering & Forward Lunge!)
      const hasMoveDir = Math.hypot(inp.mx, inp.mz) > 0.08;
      if (inp.attackQueued && phys.standupTimer <= 0 && phys.coopTimer <= 0) {
        inp.attackQueued = false;
        if (phys.attackTimer <= 0.1) {
          if (hasMoveDir) player.yaw = Math.atan2(inp.mx, inp.mz);
          phys.comboStep = phys.comboWindowTimer > 0 ? (phys.comboStep % 3) + 1 : 1;
          player.comboStep = phys.comboStep;
          phys.attackTimer = phys.comboStep === 3 ? 0.52 : phys.comboStep === 2 ? 0.42 : 0.4;
          phys.attackWindupTimer = 0.055;
          phys.attackStruck = false;
          phys.comboWindowTimer = 1.05;
          this.broadcast("combat_event", {
            type: "player_slash",
            playerId: sessionId,
            role: player.role,
            comboStep: phys.comboStep,
            x: player.x,
            y: player.y,
            z: player.z,
            yaw: player.yaw,
          });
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
        if (phys.attackTimer <= 0.04 && phys.queuedNextCombo) {
          phys.queuedNextCombo = false;
          if (hasMoveDir) player.yaw = Math.atan2(inp.mx, inp.mz);
          phys.comboStep = Math.min(3, phys.comboStep + 1);
          player.comboStep = phys.comboStep;
          phys.attackTimer = phys.comboStep === 3 ? 0.52 : 0.42;
          phys.attackWindupTimer = 0.055;
          phys.attackStruck = false;
          phys.comboWindowTimer = 1.05;
          this.broadcast("combat_event", {
            type: "player_slash",
            playerId: sessionId,
            role: player.role,
            comboStep: phys.comboStep,
            x: player.x,
            y: player.y,
            z: player.z,
            yaw: player.yaw,
          });
        }
      }

      const isBlocking =
        Boolean(inp.block) &&
        phys.standupTimer <= 0 &&
        phys.attackTimer <= 0 &&
        phys.coopTimer <= 0 &&
        phys.useItemTimer <= 0;
      player.blocking = isBlocking;

      const hero = getHeroSpec(player.role);
      const armor = getArmorSpec(player.armorId);
      const speedScale = (hero.speedMult || 1.0) * (armor.speedMult || 1.0);
      const busyFactor =
        phys.standupTimer > 0 || phys.coopTimer > 0 || phys.useItemTimer > 0
          ? 0.25
          : isBlocking
          ? 0.35
          : phys.attackTimer > 0
          ? 0.65
          : phys.movePropTimer > 0
          ? 0.72
          : 1.0;
      const maxSpd = (inp.run ? MOVE_CONFIG.runSpeed : MOVE_CONFIG.walkSpeed) * speedScale * busyFactor;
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

      if (phys.attackTimer > 0.2) {
        const lungeSpd = phys.comboStep === 3 ? 3.8 : 3.1;
        phys.vx = hasInput ? phys.vx * 0.55 + Math.sin(player.yaw) * lungeSpd * 0.55 : Math.sin(player.yaw) * lungeSpd;
        phys.vz = hasInput ? phys.vz * 0.55 + Math.cos(player.yaw) * lungeSpd * 0.55 : Math.cos(player.yaw) * lungeSpd;
      }

      if (inp.jumpQueued && phys.wasGrounded && phys.standupTimer <= 0) {
        phys.vy = MOVE_CONFIG.jumpVelocity;
        phys.jumpStartTimer = 0.18;
        phys.wasGrounded = false;
      }
      inp.jumpQueued = false;

      phys.vy += MOVE_CONFIG.gravity * clampedDt;
      if (phys.vy < -28) phys.vy = -28;

      phys.controller.computeColliderMovement(
        phys.collider,
        { x: phys.vx * clampedDt, y: phys.vy * clampedDt, z: phys.vz * clampedDt },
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

      if (grounded && !phys.wasGrounded && phys.vy < -2.5) phys.landTimer = 0.18;
      if (grounded && phys.vy < 0) phys.vy = -0.5;
      if (phys.landTimer > 0) phys.landTimer = Math.max(0, phys.landTimer - clampedDt);
      if (phys.jumpStartTimer > 0) phys.jumpStartTimer = Math.max(0, phys.jumpStartTimer - clampedDt);

      const actualVx = corrected.x / clampedDt;
      const actualVz = corrected.z / clampedDt;
      const horizSpeed = Math.hypot(actualVx, actualVz);

      if (hasInput && phys.attackTimer <= 0 && phys.movePropMode !== "pull") {
        const targetYaw = Math.atan2(inp.mx, inp.mz);
        const diff = normalizeAngle(targetYaw - player.yaw);
        const maxTurn = MOVE_CONFIG.turnSpeed * clampedDt;
        player.yaw =
          Math.abs(diff) <= maxTurn
            ? targetYaw
            : normalizeAngle(player.yaw + Math.sign(diff) * maxTurn);
      }

      if (phys.movePropTimer <= 0) phys.movePropMode = "";

      let anim = "idle";
      if (phys.standupTimer > 0) anim = "standup";
      else if (phys.coopTimer > 0) anim = phys.actionAnim || "coop_cast";
      else if (phys.useItemTimer > 0) anim = phys.actionAnim || "use_item";
      else if (phys.hitTimer > 0) anim = "hit";
      else if (player.blocking) anim = "block";
      else if (phys.attackTimer > 0) anim = `attack${phys.comboStep || 1}`;
      else if (phys.movePropTimer > 0) anim = phys.movePropMode || "push";
      else if (!grounded) anim = phys.jumpStartTimer > 0 ? "jump_start" : "jump_idle";
      else if (phys.landTimer > 0 && horizSpeed < 1.2) anim = "jump_land";
      else if (horizSpeed > 6.4) anim = "run";
      else if (horizSpeed > 0.35) anim = "walk";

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
      player.running = inp.run && horizSpeed > 6.0;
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
        if (dist <= 2.8 && (hInp?.revive || hInp?.grab || (dist <= 1.75 && helper.speed < 0.6))) {
          beingHelped = true;
        }
      });

      if (beingHelped) {
        downedPlayer.reviveProgress = Math.min(1, downedPlayer.reviveProgress + clampedDt / 1.4);
        if (downedPlayer.reviveProgress >= 1) {
          downedPlayer.downed = false;
          downedPlayer.reviveProgress = 0;
          downedPlayer.hp = Math.round(downedPlayer.maxHp * 0.65);
          downedPlayer.anim = "standup";
          const dPhys = this.bodies.get(downedId);
          if (dPhys) {
            dPhys.standupTimer = 0.75;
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
      if (this.allDownTimer >= 2.5) {
        this.allDownTimer = 0;
        this.spawnActiveZoneWave();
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

      // Boss Telegraphed AoE Ground Slam
      if (actor.kind === "boss" && actor.stunTimer <= 0) {
        if (actor.slamWindup > 0) {
          actor.slamWindup -= clampedDt;
          st.anim = "attack";
          if (actor.slamWindup <= 0) {
            this.broadcast("combat_event", {
              type: "boss_slam",
              x: st.x,
              y: st.y + 0.2,
              z: st.z,
              radius: 4.1,
            });
            this.state.players.forEach((pl, pid) => {
              if (
                !pl.downed &&
                pl.y < st.y + 0.75 &&
                Math.hypot(pl.x - st.x, pl.z - st.z) <= 4.1
              ) {
                this.applyDamageToPlayer(pid, 24);
              }
            });
          }
          return;
        }
        actor.slamCooldown -= clampedDt;
        if (actor.slamCooldown <= 0 && this.state.players.size > 0) {
          actor.slamCooldown = this.state.puzzle.bossPhase === 2 ? 5.2 : 6.8;
          actor.slamWindup = 1.1;
          this.broadcast("combat_event", {
            type: "boss_telegraph",
            x: st.x,
            y: st.y + 0.1,
            z: st.z,
            radius: 4.1,
          });
          return;
        }
      }

      actor.knockVx = approach(actor.knockVx, 0, 18 * clampedDt);
      actor.knockVz = approach(actor.knockVz, 0, 18 * clampedDt);

      let target = null;
      let targetId = null;
      let bestDist = Infinity;
      this.state.players.forEach((p, pid) => {
        if (p.downed) return;
        const d = Math.hypot(p.x - st.x, p.z - st.z);
        if (d < 16.0 && d < bestDist) {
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
        const maxTurn = 8.0 * clampedDt;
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
                st.y + 1.2,
                st.z + Math.cos(st.yaw) * 0.7,
                target.x - st.x,
                target.y + 0.9 - (st.y + 1.2),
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
          if (dist <= spec.attackRange && Math.abs(target.y - st.y) < 1.6) {
            if (actor.cooldownTimer <= 0) {
              actor.attackTimer = spec.duration;
              actor.attackStruck = false;
              actor.cooldownTimer = spec.cooldown;
            }
          } else {
            moveVx = dirX * spec.speed;
            moveVz = dirZ * spec.speed;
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
      const nz = Math.min(HALL_BOUNDS.maxZ, Math.max(HALL_BOUNDS.minZ, cur.z + corr.z));
      actor.body.setNextKinematicTranslation({ x: nx, y: ny, z: nz });

      const footOffset = MOVE_CONFIG.capsuleHalfHeight + MOVE_CONFIG.capsuleRadius;
      st.x = nx;
      st.y = ny - footOffset;
      st.z = nz;

      const spd = Math.hypot(moveVx, moveVz);
      if (actor.hitTimer > 0 || actor.stunTimer > 0) st.anim = "hit";
      else if (actor.attackTimer > 0) st.anim = "attack";
      else if (spd > 2.8) st.anim = "run";
      else if (spd > 0.25) st.anim = "walk";
      else st.anim = "idle";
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
          if (
            Math.hypot(en.x - st.x, en.z - st.z) <= 1.0 &&
            Math.abs(en.y + 1.0 - st.y) <= 1.4
          ) {
            this.applyDamageToEnemy(eid, proj.damage, proj.vx, proj.vz, 2.8, proj.fromPlayerId, 2);
            // Bunda (Healer) basic magic bolts passively mend +6 HP to the most injured nearby ally!
            if (proj.kind === "heal_bolt") {
              let neediest = null;
              let lowestRatio = 1.01;
              this.state.players.forEach((ally) => {
                if (ally.downed || ally.hp >= ally.maxHp) return;
                const r = ally.hp / Math.max(1, ally.maxHp);
                if (r < lowestRatio) {
                  lowestRatio = r;
                  neediest = ally;
                }
              });
              if (neediest) {
                neediest.hp = Math.min(neediest.maxHp, neediest.hp + 6);
              }
            }
            expired.push(id);
            break;
          }
        }
      } else {
        for (const [pid, pl] of this.state.players.entries()) {
          if (pl.downed) continue;
          if (
            Math.hypot(pl.x - st.x, pl.z - st.z) <= 0.85 &&
            Math.abs(pl.y + 1.0 - st.y) <= 1.25
          ) {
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
    this.stepCompanions(clampedDt);
    this.stepPlayers(clampedDt);
    this.stepPuzzles(clampedDt);
    this.stepEnemies(clampedDt);
    this.stepProjectiles(clampedDt);
    this.world.step();
  }

  onDispose() {
    liveRooms.delete(this.roomId);
    if (this.world) {
      this.world.free();
      this.world = null;
    }
  }
}
