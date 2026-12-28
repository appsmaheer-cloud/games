import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";

const ENEMY_MODELS = {
  minion: "/assets/kaykit/enemies/Skeleton_Minion.glb",
  warrior: "/assets/kaykit/enemies/Skeleton_Warrior.glb",
  mage: "/assets/kaykit/enemies/Skeleton_Mage.glb",
  boss: "/assets/kaykit/enemies/Skeleton_Warrior.glb",
};

const WEAPON_MODELS = {
  blade: "/assets/kaykit/enemies/weapons/Skeleton_Blade.gltf",
  axe: "/assets/kaykit/enemies/weapons/Skeleton_Axe.gltf",
  shield: "/assets/kaykit/enemies/weapons/Skeleton_Shield_Large_A.gltf",
  staff: "/assets/kaykit/enemies/weapons/Skeleton_Staff.gltf",
};

const KIND_META = {
  minion: {
    scaleXZ: 0.72,
    scaleY: 0.94,
    headScale: 0.76,
    color: "#cbd5e1",
    attackClip: "1H_Melee_Attack_Slice_Horizontal",
    rightHand: "blade",
    leftHand: null,
  },
  warrior: {
    scaleXZ: 0.82,
    scaleY: 1.06,
    headScale: 0.76,
    color: "#f97316",
    attackClip: "1H_Melee_Attack_Chop",
    rightHand: "axe",
    leftHand: "shield",
  },
  mage: {
    scaleXZ: 0.74,
    scaleY: 0.96,
    headScale: 0.76,
    color: "#c084fc",
    attackClip: "Spellcast_Shoot",
    rightHand: "staff",
    leftHand: null,
  },
  boss: {
    scaleXZ: 1.48,
    scaleY: 1.85,
    headScale: 0.78,
    color: "#f43f5e",
    attackClip: "1H_Melee_Attack_Jump_Chop",
    rightHand: "axe",
    leftHand: "shield",
  },
};

const modelCache = new Map();
const weaponCache = new Map();
const loader = new GLTFLoader();

export async function preloadEnemyModels() {
  await Promise.all([
    ...Object.entries(ENEMY_MODELS).map(async ([k, url]) => {
      if (modelCache.has(k)) return;
      const gltf = await loader.loadAsync(url);
      modelCache.set(k, gltf);
    }),
    ...Object.entries(WEAPON_MODELS).map(async ([k, url]) => {
      if (weaponCache.has(k)) return;
      const gltf = await loader.loadAsync(url);
      weaponCache.set(k, gltf.scene);
    }),
  ]);
}

// Minimal thin HP bar only (zero text clutter!)
function createMiniHpBar() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 18;
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.95, 0.14, 1);
  sprite.renderOrder = 9;
  return { sprite, canvas, ctx, tex };
}

export class EnemyRig {
  constructor(enemyState) {
    this.id = enemyState.id;
    this.kind = enemyState.kind || "minion";
    this.root = new THREE.Group();

    const meta = KIND_META[this.kind] || KIND_META.minion;
    this.meta = meta;
    const gltf = modelCache.get(this.kind) || modelCache.get("minion");

    this.model = SkeletonUtils.clone(gltf.scene);
    this.model.scale.set(meta.scaleXZ, meta.scaleY, meta.scaleXZ);

    this.meshes = [];
    this.headBone = null;
    let handR = null;
    let handL = null;

    this.model.traverse((child) => {
      if (child.name === "head") this.headBone = child;
      if (child.name === "handslot.r" || (!handR && child.name === "hand.r")) handR = child;
      if (child.name === "handslot.l" || (!handL && child.name === "hand.l")) handL = child;
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.material = Array.isArray(child.material)
          ? child.material.map((m) => m.clone())
          : child.material.clone();
        this.meshes.push(child);
      }
    });

    if (meta.rightHand && handR && weaponCache.has(meta.rightHand)) {
      handR.add(weaponCache.get(meta.rightHand).clone(true));
    }
    if (meta.leftHand && handL && weaponCache.has(meta.leftHand)) {
      handL.add(weaponCache.get(meta.leftHand).clone(true));
    }

    this.root.add(this.model);

    const ringRad = this.kind === "boss" ? 1.15 : 0.36;
    const ringGeo = new THREE.RingGeometry(ringRad, ringRad + 0.14, 28);
    ringGeo.rotateX(-Math.PI / 2);
    this.ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: meta.color,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.ring.position.y = 0.03;
    this.root.add(this.ring);

    this.plate = createMiniHpBar();
    this.plate.sprite.position.y = 2.15 * meta.scaleY;
    this.root.add(this.plate.sprite);
    this.lastHpDrawn = -1;

    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = new Map();
    const clipMap = {
      spawn: "Spawn_Ground_Skeletons",
      idle: "Idle_Combat",
      walk: "Walking_D_Skeletons",
      run: "Running_A",
      attack: meta.attackClip,
      hit: "Hit_A",
      death: "Death_C_Skeletons",
    };

    for (const [key, clipName] of Object.entries(clipMap)) {
      const clip =
        THREE.AnimationClip.findByName(gltf.animations, clipName) ||
        THREE.AnimationClip.findByName(gltf.animations, "Idle");
      if (clip) {
        const action = this.mixer.clipAction(clip);
        if (key === "spawn" || key === "attack" || key === "hit" || key === "death") {
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
        }
        this.actions.set(key, action);
      }
    }

    this.currentAnim = "";
    this.flashTimer = 0;
    this.targetPos = new THREE.Vector3(enemyState.x, enemyState.y, enemyState.z);
    this.targetYaw = enemyState.yaw || 0;
    this.initialized = false;

    this.syncServerState(enemyState);
  }

  redrawPlate(hp, maxHp) {
    if (hp === this.lastHpDrawn) return;
    this.lastHpDrawn = hp;
    const { ctx, canvas, tex } = this.plate;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.fillStyle = "rgba(10, 8, 16, 0.72)";
    ctx.fillRect(10, 5, 108, 8);
    ctx.fillStyle = this.meta.color;
    ctx.fillRect(10, 5, Math.round(108 * ratio), 8);
    tex.needsUpdate = true;
  }

  flashHit() {
    this.flashTimer = 0.14;
  }

  syncServerState(st) {
    this.targetPos.set(st.x, st.y, st.z);
    this.targetYaw = st.yaw;
    if (!this.initialized) {
      this.root.position.copy(this.targetPos);
      this.model.rotation.y = this.targetYaw;
      this.initialized = true;
    }

    this.redrawPlate(st.hp, st.maxHp);

    const nextAnim = st.anim || "idle";
    if (nextAnim !== this.currentAnim && this.actions.has(nextAnim)) {
      const prev = this.actions.get(this.currentAnim);
      const next = this.actions.get(nextAnim);
      next.reset();
      next.enabled = true;
      next.setEffectiveWeight(1);
      if (prev) prev.crossFadeTo(next, 0.12, true);
      next.play();
      this.currentAnim = nextAnim;
      if (nextAnim === "hit") this.flashHit();
    }
  }

  update(dt) {
    this.root.position.lerp(this.targetPos, 1 - Math.exp(-18 * dt));

    let diff = this.targetYaw - this.model.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.model.rotation.y += diff * (1 - Math.exp(-15 * dt));

    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      const intensity = this.flashTimer > 0 ? 0.65 : 0;
      for (const mesh of this.meshes) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m.emissive) {
            m.emissive.setHex(0xffdfa0);
            m.emissiveIntensity = intensity;
          }
        }
      }
    }

    this.mixer.update(dt);
    if (this.headBone) {
      const hs = this.meta.headScale;
      this.headBone.scale.set(hs, hs, hs);
    }
  }

  dispose() {
    this.mixer.stopAllAction();
    this.plate.tex.dispose();
    this.plate.sprite.material.dispose();
    this.ring.geometry.dispose();
    this.ring.material.dispose();
  }
}
