import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";

const ROLE_MODELS = {
  ayah: "/assets/kaykit/characters/Knight.glb",
  anak: "/assets/kaykit/characters/Mage.glb",
  pemanah: "/assets/kaykit/characters/Rogue_Hooded.glb",
};

const ROLE_META = {
  ayah: { label: "Ayah · Ksatria", color: "#f59e0b", scale: 1.05 },
  anak: { label: "Anak · Penyihir", color: "#38bdf8", scale: 0.86 },
  pemanah: { label: "Pemanah", color: "#34d399", scale: 0.98 },
};

const ANIM_MAP = {
  idle: "Idle",
  walk: "Walking_A",
  run: "Running_A",
  jump_start: "Jump_Start",
  jump_idle: "Jump_Idle",
  jump_land: "Jump_Land",
};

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

function makeNameplate(name, role) {
  const meta = ROLE_META[role] || ROLE_META.ayah;
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 84;
  const ctx = canvas.getContext("2d");

  // Rounded pill
  ctx.fillStyle = "rgba(18, 15, 26, 0.78)";
  ctx.strokeStyle = meta.color;
  ctx.lineWidth = 4;
  const r = 18;
  ctx.beginPath();
  ctx.roundRect(12, 12, 296, 60, r);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#f8f4ea";
  ctx.font = "bold 24px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(name, 160, 34);

  ctx.fillStyle = meta.color;
  ctx.font = "600 15px Segoe UI, sans-serif";
  ctx.fillText(meta.label, 160, 58);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.1, 0.55, 1);
  sprite.position.set(0, 2.75, 0);
  sprite.renderOrder = 10;
  return sprite;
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
    this.model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of mats) {
            m.envMapIntensity = 0.9;
          }
        }
      }
    });
    this.root.add(this.model);

    // Subtle ground ring for clear co-op readability
    const ringGeo = new THREE.RingGeometry(0.48, 0.62, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: meta.color,
      transparent: true,
      opacity: isLocal ? 0.65 : 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ring = new THREE.Mesh(ringGeo, ringMat);
    this.ring.position.y = 0.04;
    this.root.add(this.ring);

    // Nameplate
    this.nameplate = makeNameplate(name, role);
    this.nameplate.position.y = 2.65 * meta.scale;
    this.root.add(this.nameplate);

    // AnimationMixer with KayKit built-in clips
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = new Map();
    for (const [stateKey, clipName] of Object.entries(ANIM_MAP)) {
      const clip = THREE.AnimationClip.findByName(gltf.animations, clipName);
      if (clip) {
        const action = this.mixer.clipAction(clip);
        if (stateKey === "jump_start" || stateKey === "jump_land") {
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
        }
        this.actions.set(stateKey, action);
      }
    }

    this.currentAnim = "idle";
    const idleAction = this.actions.get("idle");
    if (idleAction) {
      idleAction.play();
    }

    // Smooth interpolation targets
    this.targetPos = new THREE.Vector3();
    this.targetYaw = Math.PI;
    this.currentSpeed = 0;
    this.initialized = false;
  }

  syncServerState(p) {
    this.targetPos.set(p.x, p.y, p.z);
    this.targetYaw = p.yaw;
    this.currentSpeed = p.speed || 0;

    if (!this.initialized) {
      this.root.position.copy(this.targetPos);
      this.model.rotation.y = this.targetYaw;
      this.initialized = true;
    }

    const nextAnim = p.anim || "idle";
    if (nextAnim !== this.currentAnim && this.actions.has(nextAnim)) {
      const prev = this.actions.get(this.currentAnim);
      const next = this.actions.get(nextAnim);
      next.reset();
      next.enabled = true;
      next.setEffectiveWeight(1);
      if (prev) {
        const fadeDur = nextAnim.startsWith("jump") ? 0.1 : 0.18;
        prev.crossFadeTo(next, fadeDur, true);
      }
      next.play();
      this.currentAnim = nextAnim;
    }
  }

  update(dt) {
    // Smooth position interpolation (no snapping, responsive to server 20Hz)
    const posLerp = 1 - Math.exp(-16 * dt);
    this.root.position.lerp(this.targetPos, posLerp);

    // Smooth gradual yaw turning
    let diff = this.targetYaw - this.model.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.model.rotation.y += diff * (1 - Math.exp(-14 * dt));

    // Anti-foot-sliding: match walk/run clip playback rate to actual velocity
    const active = this.actions.get(this.currentAnim);
    if (active) {
      if (this.currentAnim === "walk") {
        active.timeScale = THREE.MathUtils.clamp(this.currentSpeed / 3.8, 0.55, 1.35);
      } else if (this.currentAnim === "run") {
        active.timeScale = THREE.MathUtils.clamp(this.currentSpeed / 6.8, 0.75, 1.35);
      } else {
        active.timeScale = 1.0;
      }
    }

    this.mixer.update(dt);
  }

  dispose() {
    this.mixer.stopAllAction();
    if (this.nameplate?.material?.map) {
      this.nameplate.material.map.dispose();
    }
    this.nameplate?.material?.dispose();
    this.ring?.geometry?.dispose();
    this.ring?.material?.dispose();
  }
}
