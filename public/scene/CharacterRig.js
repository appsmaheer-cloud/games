import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";

const ROLE_MODELS = {
  ayah: "/assets/kaykit/characters/Knight.glb",
  anak: "/assets/kaykit/characters/Mage.glb",
  pemanah: "/assets/kaykit/characters/Rogue_Hooded.glb",
};

const ROLE_META = {
  ayah: {
    color: "#f59e0b",
    // Athletic heroic proportions (slimmer X/Z, smaller head bone — no longer chunky chibi!)
    scaleXZ: 0.74,
    scaleY: 0.98,
    headScale: 0.73,
    hideNodes: new Set([
      "1H_Sword_Offhand",
      "2H_Sword",
      "Rectangle_Shield",
      "Round_Shield",
      "Spike_Shield",
    ]),
    attacks: [
      "1H_Melee_Attack_Slice_Horizontal",
      "1H_Melee_Attack_Slice_Diagonal",
      "1H_Melee_Attack_Chop",
    ],
  },
  anak: {
    color: "#38bdf8",
    scaleXZ: 0.66,
    scaleY: 0.86,
    headScale: 0.75,
    hideNodes: new Set(["Spellbook", "Spellbook_open", "1H_Wand"]),
    attacks: [
      "Spellcast_Shoot",
      "1H_Melee_Attack_Slice_Horizontal",
      "Spellcast_Raise",
    ],
  },
  pemanah: {
    color: "#34d399",
    scaleXZ: 0.71,
    scaleY: 0.95,
    headScale: 0.73,
    hideNodes: new Set(["Knife_Offhand", "1H_Crossbow", "Knife", "Throwable"]),
    attacks: [
      "2H_Ranged_Shoot",
      "1H_Melee_Attack_Slice_Horizontal",
      "2H_Ranged_Shoot",
    ],
  },
};

const BASE_ANIM_MAP = {
  idle: "Idle",
  walk: "Walking_A",
  run: "Running_A",
  push: "Walking_B",
  pull: "Walking_Backwards",
  jump_start: "Jump_Start",
  jump_idle: "Jump_Idle",
  jump_land: "Jump_Land",
  coop_cast: "Cheer",
  hit: "Hit_A",
  downed: "Lie_Down",
  standup: "Lie_StandUp",
};

const ONE_SHOT_STATES = new Set([
  "jump_start",
  "jump_land",
  "attack1",
  "attack2",
  "attack3",
  "coop_cast",
  "hit",
  "downed",
  "standup",
]);

const cache = new Map();
const loader = new GLTFLoader();

export async function preloadCharacterModels() {
  await Promise.all(
    Object.entries(ROLE_MODELS).map(async ([role, url]) => {
      if (cache.has(role)) return;
      const gltf = await loader.loadAsync(url);
      cache.set(role, gltf);
    })
  );
}

// Feather-light minimal overhead tag (no bulky dark boxes!)
function createMinimalTag() {
  const canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 52;
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.35, 0.35, 1);
  sprite.renderOrder = 10;
  return { sprite, canvas, ctx, tex };
}

export class CharacterRig {
  constructor(role, name, isLocal = false) {
    this.role = role;
    this.name = name;
    this.isLocal = isLocal;
    this.root = new THREE.Group();

    const gltf = cache.get(role) || cache.get("ayah");
    const meta = ROLE_META[role] || ROLE_META.ayah;
    this.meta = meta;

    this.model = SkeletonUtils.clone(gltf.scene);
    this.model.scale.set(meta.scaleXZ, meta.scaleY, meta.scaleXZ);
    this.meshes = [];
    this.headBone = null;

    this.model.traverse((child) => {
      if (meta.hideNodes.has(child.name)) {
        child.visible = false;
      }
      if (child.name === "head") {
        this.headBone = child;
      }
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.material = Array.isArray(child.material)
          ? child.material.map((m) => m.clone())
          : child.material.clone();
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) m.envMapIntensity = 0.9;
        this.meshes.push(child);
      }
    });
    this.root.add(this.model);

    // Slim subtle ground indicator ring
    const ringGeo = new THREE.RingGeometry(0.38, 0.48, 24);
    ringGeo.rotateX(-Math.PI / 2);
    this.ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: meta.color,
        transparent: true,
        opacity: isLocal ? 0.65 : 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.ring.position.y = 0.04;
    this.root.add(this.ring);

    // Downed rescue circle
    const revGeo = new THREE.RingGeometry(1.65, 1.82, 32);
    revGeo.rotateX(-Math.PI / 2);
    this.reviveRing = new THREE.Mesh(
      revGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.reviveRing.position.y = 0.05;
    this.reviveRing.visible = false;
    this.root.add(this.reviveRing);

    // Minimal Name + 4px HP bar
    this.plate = createMinimalTag();
    this.plate.sprite.position.y = 2.35 * meta.scaleY;
    this.root.add(this.plate.sprite);
    this.lastPlateKey = "";

    // Speech bubble (only visible for 3.5s when chatting)
    const bCanvas = document.createElement("canvas");
    bCanvas.width = 320;
    bCanvas.height = 60;
    this.bubbleCtx = bCanvas.getContext("2d");
    this.bubbleTex = new THREE.CanvasTexture(bCanvas);
    this.bubbleTex.colorSpace = THREE.SRGBColorSpace;
    this.bubbleSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.bubbleTex, transparent: true, depthTest: false })
    );
    this.bubbleSprite.scale.set(2.1, 0.4, 1);
    this.bubbleSprite.position.y = 2.85 * meta.scaleY;
    this.bubbleSprite.visible = false;
    this.bubbleSprite.renderOrder = 12;
    this.root.add(this.bubbleSprite);
    this.bubbleTimer = 0;
    this.inShadow = false;

    // Animations
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = new Map();

    const fullMap = {
      ...BASE_ANIM_MAP,
      attack1: meta.attacks[0],
      attack2: meta.attacks[1],
      attack3: meta.attacks[2],
    };

    for (const [stateKey, clipName] of Object.entries(fullMap)) {
      const clip =
        THREE.AnimationClip.findByName(gltf.animations, clipName) ||
        THREE.AnimationClip.findByName(gltf.animations, "Idle");
      if (clip) {
        const action = this.mixer.clipAction(clip);
        if (ONE_SHOT_STATES.has(stateKey)) {
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
        }
        this.actions.set(stateKey, action);
      }
    }

    this.currentAnim = "idle";
    this.actions.get("idle")?.play();

    this.serverPos = new THREE.Vector3();
    this.serverYaw = Math.PI;
    this.currentSpeed = 0;
    this.downed = false;
    this.initialized = false;

    // Local 0ms prediction state
    this.localAttackLock = 0;
    this.localCombo = 0;
    this.localComboReset = 0;
  }

  redrawNameplate(hp, maxHp, downed, reviveProgress) {
    const revPct = Math.round((reviveProgress || 0) * 100);
    const key = `${hp}/${maxHp}/${downed}/${revPct}`;
    if (key === this.lastPlateKey) return;
    this.lastPlateKey = key;

    const { ctx, canvas, tex } = this.plate;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (downed) {
      ctx.fillStyle = "rgba(45, 32, 8, 0.85)";
      ctx.beginPath();
      ctx.roundRect(10, 4, 180, 44, 10);
      ctx.fill();
    }

    ctx.font = "bold 18px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,0.85)";
    ctx.shadowBlur = 4;
    ctx.fillStyle = downed ? "#fde047" : "#f8f4ea";
    ctx.fillText(downed ? `TOLONG (${revPct}%)` : this.name, 100, 22);
    ctx.shadowBlur = 0;

    // Ultra-thin 5px HP bar
    const ratio = downed
      ? Math.max(0.06, reviveProgress || 0)
      : Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(42, 31, 116, 6);
    ctx.fillStyle = downed ? "#facc15" : this.meta.color;
    ctx.fillRect(42, 31, Math.round(116 * ratio), 6);

    tex.needsUpdate = true;
  }

  showChatBubble(text) {
    const ctx = this.bubbleCtx;
    ctx.clearRect(0, 0, 320, 60);
    ctx.fillStyle = "rgba(255, 250, 235, 0.94)";
    ctx.strokeStyle = this.meta.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(8, 6, 304, 48, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#1c1917";
    ctx.font = "bold 16px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(text.slice(0, 30), 160, 36);
    this.bubbleTex.needsUpdate = true;
    this.bubbleSprite.visible = true;
    this.bubbleTimer = 3.6;
  }

  applyShadowVisual(inShadow) {
    if (this.inShadow === inShadow) return;
    this.inShadow = inShadow;
    for (const mesh of this.meshes) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m.emissive) {
          m.emissive.setHex(inShadow ? 0x0ea5e9 : 0x000000);
          m.emissiveIntensity = inShadow ? 0.55 : 0;
        }
        m.transparent = inShadow;
        m.opacity = inShadow ? 0.78 : 1.0;
      }
    }
  }

  transitionAnim(nextAnim) {
    if (nextAnim === this.currentAnim || !this.actions.has(nextAnim)) return;
    const prev = this.actions.get(this.currentAnim);
    const next = this.actions.get(nextAnim);
    next.reset();
    if (nextAnim.startsWith("attack")) {
      // Skip initial slow windup pose frames for instant snappy attack!
      next.time = 0.08;
      next.timeScale = 1.95;
    }
    next.enabled = true;
    next.setEffectiveWeight(1);
    if (prev) {
      const fadeDur = nextAnim.startsWith("attack") ? 0.05 : 0.13;
      prev.crossFadeTo(next, fadeDur, true);
    }
    next.play();
    this.currentAnim = nextAnim;
  }

  // Instant 0ms local attack animation on button press!
  triggerLocalAttackImmediate() {
    if (this.downed) return 0;
    this.localCombo = this.localComboReset > 0 ? (this.localCombo % 3) + 1 : 1;
    this.localComboReset = 0.9;
    this.localAttackLock = 0.28;
    const key = `attack${this.localCombo}`;
    if (this.currentAnim === key) {
      const act = this.actions.get(key);
      if (act) {
        act.reset();
        act.time = 0.08;
        act.timeScale = 1.95;
        act.play();
      }
    } else {
      this.transitionAnim(key);
    }
    return this.localCombo;
  }

  // 0ms client-side prediction for local player movement & facing
  predictLocalMovement(dt, mx, mz, run, grab) {
    if (!this.isLocal || this.downed || !this.initialized) return;
    if (this.localAttackLock > 0) this.localAttackLock = Math.max(0, this.localAttackLock - dt);
    if (this.localComboReset > 0) this.localComboReset = Math.max(0, this.localComboReset - dt);

    const mag = Math.hypot(mx, mz);
    if (mag > 0.06) {
      const spd = (run ? 8.6 : 5.7) * (this.localAttackLock > 0 ? 0.55 : grab ? 0.72 : 1.0);
      this.root.position.x += (mx / Math.max(1, mag)) * spd * dt;
      this.root.position.z += (mz / Math.max(1, mag)) * spd * dt;
      this.currentSpeed = spd * Math.min(1, mag);

      if (this.localAttackLock <= 0 && !grab) {
        const desiredYaw = Math.atan2(mx, mz);
        let diff = desiredYaw - this.model.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.model.rotation.y += diff * Math.min(1, 18 * dt);
      }

      if (this.localAttackLock <= 0 && this.serverGrounded) {
        this.transitionAnim(grab ? "pull" : run ? "run" : "walk");
      }
    } else {
      this.currentSpeed = 0;
      if (this.localAttackLock <= 0 && this.serverGrounded && !this.currentAnim.startsWith("jump")) {
        this.transitionAnim("idle");
      }
    }
  }

  syncServerState(p) {
    this.serverPos.set(p.x, p.y, p.z);
    this.serverYaw = p.yaw;
    this.serverGrounded = Boolean(p.grounded);
    if (!this.isLocal) {
      this.currentSpeed = p.speed || 0;
    }
    this.downed = Boolean(p.downed);
    this.reviveRing.visible = this.downed;
    this.applyShadowVisual(Boolean(p.inShadow));

    if (!this.initialized) {
      this.root.position.copy(this.serverPos);
      this.model.rotation.y = this.serverYaw;
      this.initialized = true;
    } else if (this.isLocal) {
      // Snap only if teleported or blocked hard by a wall (> 2.2m divergence)
      if (this.root.position.distanceTo(this.serverPos) > 2.2) {
        this.root.position.copy(this.serverPos);
      }
    }

    this.redrawNameplate(p.hp ?? 100, p.maxHp ?? 100, this.downed, p.reviveProgress ?? 0);

    const nextAnim = p.anim || "idle";
    if (!this.isLocal || this.downed || !this.serverGrounded || nextAnim === "push" || nextAnim === "pull" || nextAnim === "hit" || nextAnim === "standup" || nextAnim === "coop_cast") {
      if (this.localAttackLock <= 0 || this.downed) {
        this.transitionAnim(nextAnim);
      }
    }
  }

  update(dt, elapsed = 0) {
    if (this.isLocal) {
      // Gentle server reconciliation (keeps walls/stairs accurate without rubber-banding!)
      const recXZ = 1 - Math.exp(-11 * dt);
      const recY = 1 - Math.exp(-22 * dt);
      this.root.position.x += (this.serverPos.x - this.root.position.x) * recXZ;
      this.root.position.z += (this.serverPos.z - this.root.position.z) * recXZ;
      this.root.position.y += (this.serverPos.y - this.root.position.y) * recY;
    } else {
      const posLerp = 1 - Math.exp(-18 * dt);
      this.root.position.lerp(this.serverPos, posLerp);

      let diff = this.serverYaw - this.model.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.model.rotation.y += diff * (1 - Math.exp(-16 * dt));
    }

    if (this.reviveRing.visible) {
      this.reviveRing.scale.setScalar(1 + Math.sin(elapsed * 6) * 0.07);
    }

    if (this.bubbleTimer > 0) {
      this.bubbleTimer -= dt;
      if (this.bubbleTimer <= 0) this.bubbleSprite.visible = false;
    }

    const active = this.actions.get(this.currentAnim);
    if (active) {
      if (this.currentAnim === "walk" || this.currentAnim === "push" || this.currentAnim === "pull") {
        active.timeScale = THREE.MathUtils.clamp(this.currentSpeed / 4.2, 0.75, 1.45);
      } else if (this.currentAnim === "run") {
        active.timeScale = THREE.MathUtils.clamp(this.currentSpeed / 7.0, 0.9, 1.45);
      } else if (this.currentAnim.startsWith("attack")) {
        active.timeScale = 1.95;
      } else {
        active.timeScale = 1.1;
      }
    }

    this.mixer.update(dt);

    // Apply heroic head proportion after animation pose update so chibi head stays sleek!
    if (this.headBone) {
      const hs = this.meta.headScale;
      this.headBone.scale.set(hs, hs * 0.96, hs);
    }
  }

  dispose() {
    this.mixer.stopAllAction();
    this.plate.tex.dispose();
    this.plate.sprite.material.dispose();
    this.bubbleTex.dispose();
    this.bubbleSprite.material.dispose();
    this.ring.geometry.dispose();
    this.ring.material.dispose();
    this.reviveRing.geometry.dispose();
    this.reviveRing.material.dispose();
  }
}
