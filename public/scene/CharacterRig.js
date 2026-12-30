import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import {
  HERO_ROSTER,
  APPEARANCES,
  COSMETIC_CLOAKS,
  getHeroSpec,
  getAppearanceSpec,
  getWeaponSpec,
  getArmorSpec,
} from "/shared/EquipmentCatalog.js";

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
  heal_cast: "Spellcast_Raise",
  use_item: "Use_Item",
  throw_item: "Throw",
  hit: "Hit_A",
  block: "Blocking",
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
  "heal_cast",
  "use_item",
  "throw_item",
  "hit",
  "downed",
  "standup",
]);

// Deduplicate URL loading so Mage.glb is loaded only once across Anak & Tabib!
const urlCache = new Map();
const loader = new GLTFLoader();
let sharedDropShadowTex = null;

function getDropShadowTexture() {
  if (sharedDropShadowTex) return sharedDropShadowTex;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, "rgba(12, 8, 18, 0.56)");
  grad.addColorStop(0.55, "rgba(12, 8, 18, 0.28)");
  grad.addColorStop(1, "rgba(12, 8, 18, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  sharedDropShadowTex = new THREE.CanvasTexture(c);
  return sharedDropShadowTex;
}

async function loadGltfWithRetry(url, maxRetries = 3) {
  let lastErr = null;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const bustUrl = attempt === 1 ? url : `${url}?r=${attempt}_${Date.now()}`;
      return await loader.loadAsync(bustUrl);
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 420 * attempt));
    }
  }
  throw lastErr;
}

export async function preloadCharacterModels() {
  const uniqueUrls = Array.from(
    new Set([
      ...Object.values(HERO_ROSTER).map((h) => h.modelUrl),
      ...Object.values(APPEARANCES).map((a) => a.modelUrl),
    ])
  );
  await Promise.all(
    uniqueUrls.map(async (url) => {
      if (urlCache.has(url)) return;
      try {
        const gltf = await loadGltfWithRetry(url, 3);
        urlCache.set(url, gltf);
      } catch (err) {
        console.warn("[CharacterRig] Gagal memuat model:", url, err?.message || err);
      }
    })
  );
}

function createMinimalTag() {
  const canvas = document.createElement("canvas");
  canvas.width = 210;
  canvas.height = 54;
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.42, 0.36, 1);
  sprite.renderOrder = 10;
  return { sprite, canvas, ctx, tex };
}

export class CharacterRig {
  constructor(role, name, isLocal = false, initialWeaponId = "", initialArmorId = "", initialAppearanceId = "") {
    this.role = role;
    this.name = name;
    this.isLocal = isLocal;
    this.root = new THREE.Group();

    const meta = getHeroSpec(role);
    this.meta = meta;
    const appSpec = getAppearanceSpec(role, initialAppearanceId);
    this.appearanceId = appSpec.id;
    this.appearanceSpec = appSpec;
    const gltf = urlCache.get(appSpec.modelUrl) || urlCache.get(meta.modelUrl) || Array.from(urlCache.values())[0];
    this.gltf = gltf;

    this.model = SkeletonUtils.clone(gltf.scene);
    this.model.scale.set(meta.scaleXZ, meta.scaleY, meta.scaleXZ);
    this.meshes = [];
    this.armorMaterials = [];
    this.nodeMap = new Map();
    this.headBone = null;

    this.model.traverse((child) => {
      if (child.name) {
        this.nodeMap.set(child.name, child);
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
        const isWeaponNode = meta.allEquipNodes.includes(child.name) ||
          (child.parent && meta.allEquipNodes.includes(child.parent.name));
        for (const m of mats) {
          m.envMapIntensity = 0.95;
          m.userData = {
            baseColor: m.color ? m.color.clone() : new THREE.Color(0xffffff),
            baseRoughness: m.roughness ?? 0.75,
            baseMetalness: m.metalness ?? 0.1,
            isWeaponNode,
          };
          if (!isWeaponNode) this.armorMaterials.push(m);
        }
        this.meshes.push(child);
      }
    });
    this.root.add(this.model);

    // Grounded Fake Drop-Shadow Blob (keeps characters grounded even in Mode Rendah HP!)
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 1.18).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: getDropShadowTexture(),
        transparent: true,
        depthWrite: false,
      })
    );
    shadowPlane.position.y = 0.025;
    this.dropShadow = shadowPlane;
    this.root.add(shadowPlane);

    // Slim subtle ground indicator ring
    const ringGeo = new THREE.RingGeometry(0.38, 0.48, 24);
    ringGeo.rotateX(-Math.PI / 2);
    this.ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: meta.color,
        transparent: true,
        opacity: isLocal ? 0.68 : 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.ring.position.y = 0.04;
    this.root.add(this.ring);

    // Solar Shield / Block Guard Ring & Translucent Guard Dome!
    const shGeo = new THREE.RingGeometry(0.62, 0.74, 28);
    shGeo.rotateX(-Math.PI / 2);
    this.shieldRing = new THREE.Mesh(
      shGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.shieldRing.position.y = 0.06;
    this.shieldRing.visible = false;
    this.root.add(this.shieldRing);

    this.blockDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.blockDome.position.y = 1.05;
    this.blockDome.visible = false;
    this.root.add(this.blockDome);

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

    this.plate = createMinimalTag();
    this.plate.sprite.position.y = 2.35 * meta.scaleY;
    this.root.add(this.plate.sprite);
    this.lastPlateKey = "";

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

    for (const [stateKey, clipName] of Object.entries(BASE_ANIM_MAP)) {
      this.bindAnimClip(stateKey, clipName);
    }

    this.weaponId = "";
    this.armorId = "";
    this.headAccId = "none";
    this.backAccId = "none";
    this.cosmeticAuraId = "aura_default";
    this.headAccGroup = null;
    this.backAccGroup = null;
    this.customAuraRing = null;
    this.applyEquipment(
      initialWeaponId || meta.defaultWeapon,
      initialArmorId || meta.defaultArmor
    );
    this.applyAccessories("none", "none", "aura_default");

    this.currentAnim = "idle";
    this.actions.get("idle")?.play();

    this.serverPos = new THREE.Vector3();
    this.serverYaw = Math.PI;
    this.currentSpeed = 0;
    this.downed = false;
    this.initialized = false;

    this.localAttackLock = 0;
    this.localCombo = 0;
    this.localComboReset = 0;
  }

  bindAnimClip(stateKey, clipName) {
    const clip =
      THREE.AnimationClip.findByName(this.gltf.animations, clipName) ||
      THREE.AnimationClip.findByName(this.gltf.animations, "Idle");
    if (!clip) return;
    const action = this.mixer.clipAction(clip);
    if (ONE_SHOT_STATES.has(stateKey)) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    this.actions.set(stateKey, action);
  }

  // Live 3D Weapon & Armor Switcher!
  applyEquipment(weaponId, armorId) {
    const wSpec = getWeaponSpec(this.role, weaponId || this.weaponId);
    const aSpec = getArmorSpec(armorId || this.armorId);

    if (wSpec.id !== this.weaponId) {
      this.weaponId = wSpec.id;
      const showSet = new Set(wSpec.showNodes);
      for (const nodeName of this.meta.allEquipNodes) {
        const node = this.nodeMap.get(nodeName);
        if (node) node.visible = showSet.has(nodeName);
      }
      // Update 3-hit combo animation clips to match 1H / 2H / Dualwield / Ranged / Staff!
      this.bindAnimClip("attack1", wSpec.attacks[0]);
      this.bindAnimClip("attack2", wSpec.attacks[1]);
      this.bindAnimClip("attack3", wSpec.attacks[2]);
    }

    if (aSpec.id !== this.armorId) {
      this.armorId = aSpec.id;
      this.applyAppearanceNodes();
      this.refreshArmorAndShadowMaterials();
    }
  }

  // Live 3D Cosmetic Accessories (Headgear, Back Wings/Capes/Scarf, Foot Aura)
  applyAccessories(headAccId = "none", backAccId = "none", auraId = "aura_default") {
    const hId = headAccId || "none";
    const bId = backAccId || "none";
    const aId = auraId || "aura_default";

    if (hId !== this.headAccId || (hId !== "none" && !this.headAccGroup)) {
      if (this.headAccGroup) {
        this.headAccGroup.parent?.remove(this.headAccGroup);
        this.headAccGroup = null;
      }
      this.headAccId = hId;
      if (hId !== "none") {
        const g = new THREE.Group();
        const anchor = this.headBone || this.model;
        g.position.set(0, this.headBone ? 0.88 : 1.94, 0);
        g.scale.setScalar(1.22);
        if (hId === "mahkota_emas") {
          const mat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.35, metalness: 0.72, roughness: 0.25 });
          g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.14, 10), mat));
          for (let i = 0; i < 5; i++) {
            const ang = (i / 5) * Math.PI * 2;
            const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.18, 4), mat);
            spike.position.set(Math.cos(ang) * 0.22, 0.14, Math.sin(ang) * 0.22);
            g.add(spike);
          }
        } else if (hId === "tiara_zamrud") {
          const band = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.032, 8, 20), new THREE.MeshStandardMaterial({ color: 0xfde68a, metalness: 0.75, roughness: 0.22 }));
          band.rotation.x = Math.PI / 2;
          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.9 }));
          gem.position.set(0, 0.05, 0.27);
          g.add(band, gem);
        } else if (hId === "topi_bintang") {
          const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.50, 0.04, 14), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.6 }));
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 12), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.55 }));
          cone.position.y = 0.30;
          const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
          star.position.set(0, 0.62, 0);
          g.add(brim, cone, star);
        } else if (hId === "tanduk_ksatria") {
          const hMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.35 });
          [-1, 1].forEach((side) => {
            const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.38, 6), hMat);
            horn.position.set(side * 0.28, 0.14, 0);
            horn.rotation.z = -side * 0.72;
            g.add(horn);
          });
        } else if (hId === "pita_cahaya") {
          const pMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.32, roughness: 0.4 });
          [-1, 1].forEach((side) => {
            const bow = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.26, 6), pMat);
            bow.position.set(side * 0.17, 0.04, 0.24);
            bow.rotation.z = side * Math.PI * 0.5;
            g.add(bow);
          });
          const knot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
          knot.position.set(0, 0.04, 0.26);
          g.add(knot);
        } else if (hId === "lingkar_surya") {
          const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 8, 24), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
          halo.rotation.x = Math.PI / 2;
          halo.position.y = 0.28;
          g.add(halo);
        }
        anchor.add(g);
        this.headAccGroup = g;
      }
    }

    if (bId !== this.backAccId || (bId !== "none" && !this.backAccGroup)) {
      if (this.backAccGroup) {
        this.backAccGroup.parent?.remove(this.backAccGroup);
        this.backAccGroup = null;
      }
      this.backAccId = bId;
      if (bId !== "none") {
        const g = new THREE.Group();
        g.position.set(0, 0.96, -0.34);
        if (bId === "jubah_merah" || bId === "jubah_biru") {
          const col = bId === "jubah_merah" ? 0xdc2626 : 0x2563eb;
          const cape = new THREE.Mesh(
            new THREE.BoxGeometry(0.76, 0.96, 0.06),
            new THREE.MeshStandardMaterial({ color: col, roughness: 0.72, side: THREE.DoubleSide })
          );
          cape.rotation.x = 0.16;
          cape.position.y = -0.18;
          g.add(cape);
        } else if (bId === "syal_emas") {
          const mat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.22, roughness: 0.48 });
          const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.88, 0.05), mat);
          tailL.position.set(-0.14, -0.22, -0.02);
          tailL.rotation.z = 0.18;
          const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.76, 0.05), mat);
          tailR.position.set(0.16, -0.18, -0.02);
          tailR.rotation.z = -0.22;
          g.add(tailL, tailR);
        } else if (bId === "sayap_cahaya" || bId === "sayap_bayang") {
          const isLight = bId === "sayap_cahaya";
          const wMat = new THREE.MeshStandardMaterial({
            color: isLight ? 0xfffbeb : 0x6366f1,
            emissive: isLight ? 0xfde68a : 0x4f46e5,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0.88,
            side: THREE.DoubleSide,
          });
          [-1, 1].forEach((side) => {
            const wing = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.46, 0.05), wMat);
            wing.position.set(side * 0.42, 0.12, -0.06);
            wing.rotation.y = side * 0.36;
            wing.rotation.z = side * 0.24;
            g.add(wing);
          });
        }
        this.model.add(g);
        this.backAccGroup = g;
      }
    }

    if (aId !== this.cosmeticAuraId || !this.customAuraRing) {
      this.cosmeticAuraId = aId;
      if (!this.customAuraRing) {
        const rg = new THREE.RingGeometry(0.62, 0.78, 28);
        rg.rotateX(-Math.PI / 2);
        this.customAuraRing = new THREE.Mesh(
          rg,
          new THREE.MeshBasicMaterial({
            color: 0xfde68a,
            transparent: true,
            opacity: 0.68,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        this.customAuraRing.position.y = 0.06;
        this.root.add(this.customAuraRing);
      }
      const spec = COSMETIC_CLOAKS.find((c) => c.id === aId);
      if (aId === "aura_default" || !spec) {
        this.customAuraRing.visible = false;
      } else {
        this.customAuraRing.visible = true;
        this.customAuraRing.material.color.setHex(spec.colorHex || 0xfde68a);
      }
    }
  }

  applyAppearanceNodes() {
    const app = this.appearanceSpec || getAppearanceSpec(this.role, this.appearanceId);
    const helmKey = app.helmNode ?? this.meta.helmNode;
    const capeKey = app.capeNode ?? this.meta.capeNode;
    if (helmKey) {
      const helm = this.nodeMap.get(helmKey);
      if (helm) helm.visible = Boolean(app.showHelm);
    }
    if (capeKey) {
      const cape = this.nodeMap.get(capeKey);
      if (cape) cape.visible = Boolean(app.showCape);
    }
    if (this.headBone && !this.healerCrownMesh && app.healerCrown) {
      const crownGroup = new THREE.Group();
      const circlet = new THREE.Mesh(
        new THREE.TorusGeometry(0.34, 0.038, 8, 24).rotateX(Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.35, metalness: 0.7, roughness: 0.25 })
      );
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.085, 0),
        new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.6, roughness: 0.2 })
      );
      gem.position.set(0, 0.04, 0.34);
      crownGroup.add(circlet, gem);
      crownGroup.position.set(0, 0.44, 0);
      this.headBone.add(crownGroup);
      this.healerCrownMesh = crownGroup;
    }
    if (this.healerCrownMesh) {
      this.healerCrownMesh.visible = Boolean(app.healerCrown);
    }
  }

  refreshArmorAndShadowMaterials() {
    const aSpec = getArmorSpec(this.armorId);
    const app = this.appearanceSpec || getAppearanceSpec(this.role, this.appearanceId);
    const cosTint = app?.tintHex || null;

    for (const m of this.armorMaterials) {
      const base = m.userData?.baseColor;
      if (base && m.color) {
        m.color.copy(base);
        if (cosTint) {
          m.color.lerp(new THREE.Color(cosTint), 0.34);
        }
      }
      m.metalness = aSpec.metalness;
      m.roughness = aSpec.roughness;

      if (m.emissive) {
        if (this.inShadow) {
          m.emissive.setHex(0x0ea5e9);
          m.emissiveIntensity = 0.55;
        } else {
          m.emissive.setHex(aSpec.emissiveHex || 0x000000);
          m.emissiveIntensity = aSpec.emissiveIntensity || 0;
        }
      }
      m.transparent = this.inShadow;
      m.opacity = this.inShadow ? 0.78 : 1.0;
    }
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
      ctx.roundRect(10, 4, 190, 44, 10);
      ctx.fill();
    }

    ctx.font = "bold 17px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,0.85)";
    ctx.shadowBlur = 4;
    ctx.fillStyle = downed ? "#fde047" : "#f8f4ea";
    ctx.fillText(downed ? `TOLONG (${revPct}%)` : this.name, 105, 22);
    ctx.shadowBlur = 0;

    const ratio = downed
      ? Math.max(0.06, reviveProgress || 0)
      : Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(45, 31, 120, 6);
    ctx.fillStyle = downed ? "#facc15" : this.meta.color;
    ctx.fillRect(45, 31, Math.round(120 * ratio), 6);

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
    this.refreshArmorAndShadowMaterials();
  }

  transitionAnim(nextAnim) {
    if (nextAnim === this.currentAnim || !this.actions.has(nextAnim)) return;
    const prev = this.actions.get(this.currentAnim);
    const next = this.actions.get(nextAnim);
    next.reset();
    if (nextAnim.startsWith("attack")) {
      next.time = 0.04;
      next.timeScale = nextAnim === "attack3" ? 1.28 : 1.38;
    }
    next.enabled = true;
    next.setEffectiveWeight(1);
    if (prev) {
      const fadeDur = nextAnim.startsWith("attack") ? 0.08 : 0.15;
      prev.crossFadeTo(next, fadeDur, true);
    }
    next.play();
    this.currentAnim = nextAnim;
  }

  triggerLocalAttackImmediate(steerYaw = null) {
    if (this.downed) return 0;
    // Prevent mid-swing animation clipping when mashing button; allow smooth chain in final 35% of swing!
    if (this.localAttackLock > 0.13) return 0;
    if (typeof steerYaw === "number" && !Number.isNaN(steerYaw)) {
      this.model.rotation.y = steerYaw;
      this.serverYaw = steerYaw;
    }
    this.localCombo = this.localComboReset > 0 ? (this.localCombo % 3) + 1 : 1;
    this.localComboReset = 1.05;
    this.localAttackLock = this.localCombo === 3 ? 0.5 : 0.39;
    const key = `attack${this.localCombo}`;
    if (this.currentAnim === key) {
      const act = this.actions.get(key);
      if (act) {
        act.reset();
        act.time = 0.04;
        act.timeScale = 1.38;
        act.play();
      }
    } else {
      this.transitionAnim(key);
    }
    return this.localCombo;
  }

  predictLocalMovement(dt, mx, mz, run, grab) {
    if (!this.isLocal || this.downed || !this.initialized) return;
    if (this.localAttackLock > 0) this.localAttackLock = Math.max(0, this.localAttackLock - dt);
    if (this.localComboReset > 0) this.localComboReset = Math.max(0, this.localComboReset - dt);

    const aSpec = getArmorSpec(this.armorId);
    const speedScale = (this.meta.speedMult || 1.0) * (aSpec.speedMult || 1.0);
    const mag = Math.hypot(mx, mz);
    if (mag > 0.06) {
      const spd =
        (run ? 8.6 : 5.7) *
        speedScale *
        (this.localAttackLock > 0 ? 0.55 : grab ? 0.72 : 1.0);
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
      if (
        this.localAttackLock <= 0 &&
        this.serverGrounded &&
        !this.currentAnim.startsWith("jump") &&
        this.currentAnim !== "heal_cast" &&
        this.currentAnim !== "use_item" &&
        this.currentAnim !== "throw_item"
      ) {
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
    this.blocking = Boolean(p.blocking);
    this.reviveRing.visible = this.downed;
    this.shieldRing.visible = !this.downed && ((p.shieldBuffTimer || 0) > 0 || this.blocking);
    if (this.blockDome) this.blockDome.visible = !this.downed && this.blocking;

    if (p.weaponId || p.armorId) {
      this.applyEquipment(p.weaponId || this.weaponId, p.armorId || this.armorId);
    }
    if (
      (p.headAccId || "none") !== this.headAccId ||
      (p.backAccId || "none") !== this.backAccId ||
      (p.cosmeticAuraId || "aura_default") !== this.cosmeticAuraId
    ) {
      this.applyAccessories(p.headAccId || "none", p.backAccId || "none", p.cosmeticAuraId || "aura_default");
    }
    this.applyShadowVisual(Boolean(p.inShadow));

    if (!this.initialized) {
      this.root.position.copy(this.serverPos);
      this.model.rotation.y = this.serverYaw;
      this.initialized = true;
    } else if (this.isLocal) {
      if (this.root.position.distanceTo(this.serverPos) > 2.2) {
        this.root.position.copy(this.serverPos);
      }
    }

    this.redrawNameplate(p.hp ?? 100, p.maxHp ?? 100, this.downed, p.reviveProgress ?? 0);

    const nextAnim = p.anim || "idle";
    if (
      !this.isLocal ||
      this.downed ||
      !this.serverGrounded ||
      nextAnim === "push" ||
      nextAnim === "pull" ||
      nextAnim === "hit" ||
      nextAnim === "block" ||
      nextAnim === "standup" ||
      nextAnim === "coop_cast" ||
      nextAnim === "heal_cast" ||
      nextAnim === "use_item" ||
      nextAnim === "throw_item"
    ) {
      if (this.localAttackLock <= 0 || this.downed) {
        this.transitionAnim(nextAnim);
      }
    }
  }

  update(dt, elapsed = 0) {
    if (this.isLocal) {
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
    if (this.shieldRing.visible) {
      this.shieldRing.scale.setScalar(1 + Math.sin(elapsed * 8) * 0.08);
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
        active.timeScale = 1.15;
      }
    }

    this.mixer.update(dt);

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
    if (this.dropShadow) {
      this.dropShadow.geometry.dispose();
      this.dropShadow.material.dispose();
    }
    this.shieldRing.geometry.dispose();
    this.shieldRing.material.dispose();
    if (this.blockDome) {
      this.blockDome.geometry.dispose();
      this.blockDome.material.dispose();
    }
    this.reviveRing.geometry.dispose();
    this.reviveRing.material.dispose();
  }
}
