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
    label: "Ayah · Ksatria",
    color: "#f59e0b",
    scale: 1.05,
    attacks: [
      "1H_Melee_Attack_Slice_Horizontal",
      "1H_Melee_Attack_Slice_Diagonal",
      "1H_Melee_Attack_Chop",
    ],
  },
  anak: {
    label: "Anak · Penyihir",
    color: "#38bdf8",
    scale: 0.86,
    attacks: [
      "Spellcast_Shoot",
      "1H_Melee_Attack_Slice_Horizontal",
      "Spellcast_Raise",
    ],
  },
  pemanah: {
    label: "Pemanah",
    color: "#34d399",
    scale: 0.98,
    attacks: [
      "Dualwield_Melee_Attack_Slice",
      "Dualwield_Melee_Attack_Chop",
      "Dualwield_Melee_Attack_Stab",
    ],
  },
};

const BASE_ANIM_MAP = {
  idle: "Idle",
  walk: "Walking_A",
  run: "Running_A",
  push: "Walking_B",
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

function createNameplateCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 104;
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.15, 0.7, 1);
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

    this.model = SkeletonUtils.clone(gltf.scene);
    this.model.scale.setScalar(meta.scale);
    this.meshes = [];
    this.model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.material = Array.isArray(child.material)
          ? child.material.map((m) => m.clone())
          : child.material.clone();
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          m.envMapIntensity = 0.9;
        }
        this.meshes.push(child);
      }
    });
    this.root.add(this.model);

    // Role ground ring
    const ringGeo = new THREE.RingGeometry(0.48, 0.62, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: meta.color,
      transparent: true,
      opacity: isLocal ? 0.68 : 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ring = new THREE.Mesh(ringGeo, ringMat);
    this.ring.position.y = 0.04;
    this.root.add(this.ring);

    // Golden Revive Zone Ring (visible only when downed!)
    const revGeo = new THREE.RingGeometry(1.75, 1.95, 36);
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

    // Floating Nameplate + HP/Revive Bar
    this.plate = createNameplateCanvas();
    this.plate.sprite.position.y = 2.7 * meta.scale;
    this.root.add(this.plate.sprite);
    this.lastPlateKey = "";

    // Floating Speech Bubble for Family Co-op Chat
    const bCanvas = document.createElement("canvas");
    bCanvas.width = 360;
    bCanvas.height = 72;
    this.bubbleCtx = bCanvas.getContext("2d");
    this.bubbleTex = new THREE.CanvasTexture(bCanvas);
    this.bubbleTex.colorSpace = THREE.SRGBColorSpace;
    this.bubbleSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.bubbleTex, transparent: true, depthTest: false })
    );
    this.bubbleSprite.scale.set(2.5, 0.5, 1);
    this.bubbleSprite.position.y = 3.35 * meta.scale;
    this.bubbleSprite.visible = false;
    this.bubbleSprite.renderOrder = 12;
    this.root.add(this.bubbleSprite);
    this.bubbleTimer = 0;
    this.inShadow = false;

    // Build AnimationMixer actions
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
        if (stateKey.startsWith("attack")) {
          action.timeScale = 1.45; // snappy responsive swing
        }
        this.actions.set(stateKey, action);
      }
    }

    this.currentAnim = "idle";
    const idleAction = this.actions.get("idle");
    if (idleAction) idleAction.play();

    this.targetPos = new THREE.Vector3();
    this.targetYaw = Math.PI;
    this.currentSpeed = 0;
    this.downed = false;
    this.initialized = false;
  }

  redrawNameplate(hp, maxHp, downed, reviveProgress) {
    const revPct = Math.round((reviveProgress || 0) * 100);
    const key = `${hp}/${maxHp}/${downed}/${revPct}`;
    if (key === this.lastPlateKey) return;
    this.lastPlateKey = key;

    const meta = ROLE_META[this.role] || ROLE_META.ayah;
    const { ctx, canvas, tex } = this.plate;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "rgba(18, 15, 26, 0.82)";
    ctx.strokeStyle = downed ? "#facc15" : meta.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(12, 8, 296, 86, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f8f4ea";
    ctx.font = "bold 22px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(this.name, 160, 32);

    ctx.fillStyle = downed ? "#fde047" : meta.color;
    ctx.font = "600 14px Segoe UI, sans-serif";
    ctx.fillText(
      downed ? `TOLONG! Tahan F (${revPct}%)` : meta.label,
      160,
      54
    );

    // Bar
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(32, 68, 256, 12);
    const ratio = downed
      ? Math.max(0.05, reviveProgress || 0)
      : Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.fillStyle = downed ? "#facc15" : "#4ade80";
    ctx.fillRect(32, 68, Math.round(256 * ratio), 12);

    tex.needsUpdate = true;
  }

  showChatBubble(text) {
    const ctx = this.bubbleCtx;
    ctx.clearRect(0, 0, 360, 72);
    ctx.fillStyle = "rgba(255, 250, 235, 0.95)";
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(10, 8, 340, 54, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#1c1917";
    ctx.font = "bold 18px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(text.slice(0, 32), 180, 41);
    this.bubbleTex.needsUpdate = true;
    this.bubbleSprite.visible = true;
    this.bubbleTimer = 4.2;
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

  syncServerState(p) {
    this.targetPos.set(p.x, p.y, p.z);
    this.targetYaw = p.yaw;
    this.currentSpeed = p.speed || 0;
    this.downed = Boolean(p.downed);
    this.reviveRing.visible = this.downed;
    this.applyShadowVisual(Boolean(p.inShadow));

    if (!this.initialized) {
      this.root.position.copy(this.targetPos);
      this.model.rotation.y = this.targetYaw;
      this.initialized = true;
    }

    this.redrawNameplate(p.hp ?? 100, p.maxHp ?? 100, this.downed, p.reviveProgress ?? 0);

    const nextAnim = p.anim || "idle";
    if (nextAnim !== this.currentAnim && this.actions.has(nextAnim)) {
      const prev = this.actions.get(this.currentAnim);
      const next = this.actions.get(nextAnim);
      next.reset();
      next.enabled = true;
      next.setEffectiveWeight(1);
      if (prev) {
        const fadeDur =
          nextAnim.startsWith("attack") || nextAnim === "hit" ? 0.08 : 0.16;
        prev.crossFadeTo(next, fadeDur, true);
      }
      next.play();
      this.currentAnim = nextAnim;
    }
  }

  update(dt, elapsed = 0) {
    const posLerp = 1 - Math.exp(-16 * dt);
    this.root.position.lerp(this.targetPos, posLerp);

    let diff = this.targetYaw - this.model.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.model.rotation.y += diff * (1 - Math.exp(-14 * dt));

    if (this.reviveRing.visible) {
      const pulse = 1 + Math.sin(elapsed * 6) * 0.07;
      this.reviveRing.scale.setScalar(pulse);
    }

    if (this.bubbleTimer > 0) {
      this.bubbleTimer -= dt;
      if (this.bubbleTimer <= 0) this.bubbleSprite.visible = false;
    }

    const active = this.actions.get(this.currentAnim);
    if (active) {
      if (this.currentAnim === "walk" || this.currentAnim === "push") {
        active.timeScale = THREE.MathUtils.clamp(this.currentSpeed / 3.2, 0.55, 1.25);
      } else if (this.currentAnim === "run") {
        active.timeScale = THREE.MathUtils.clamp(this.currentSpeed / 6.8, 0.75, 1.35);
      } else if (this.currentAnim.startsWith("attack")) {
        active.timeScale = 1.45;
      } else {
        active.timeScale = 1.0;
      }
    }

    this.mixer.update(dt);
  }

  dispose() {
    this.mixer.stopAllAction();
    this.plate.tex.dispose();
    this.plate.sprite.material.dispose();
    this.ring.geometry.dispose();
    this.ring.material.dispose();
    this.reviveRing.geometry.dispose();
    this.reviveRing.material.dispose();
  }
}
