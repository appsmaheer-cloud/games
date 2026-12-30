import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { buildTempleHall } from "/scene/TempleHall.js";
import { buildPuzzleZone } from "/scene/PuzzleZone.js";
import { preloadCharacterModels, CharacterRig } from "/scene/CharacterRig.js";
import { preloadEnemyModels, EnemyRig } from "/scene/EnemyRig.js";
import { CombatVfxManager } from "/scene/CombatVfx.js";
import { SoundEngine, MUSIC_PRESETS } from "/audio/SoundEngine.js";
import { initFloatingJoystick } from "/client/controls/FloatingJoystick.js";
import { SlashTrailVfx } from "/client/combat/SlashTrailVfx.js";
import { DigimonTacticalArena } from "/client/combat/DigimonTacticalArena.js";
import { WaypointArrow3D } from "/client/guidance/WaypointArrow3D.js";
import { populateServerDropdown, renderPaperDollAndBag } from "/client/ui/RpgScreens.js";
import { renderFullSagaWorldModal } from "/client/ui/WorldSagaMap.js";
import {
  getHeadAccSvg,
  getBackAccSvg,
  getAuraSvg,
  getWeaponSvg,
  getSkinAvatarSvg,
} from "/client/ui/AccessoryIconTiles.js";
import { MiniGameHub } from "/client/ui/MiniGameHub.js";
import {
  CORE_ROLES,
  HERO_ROSTER,
  APPEARANCES,
  ARMOR_SETS,
  RARITY_META,
  COSMETIC_CLOAKS,
  HEAD_ACCESSORIES,
  BACK_ACCESSORIES,
  ACHIEVEMENTS,
  MAX_UPGRADE_LEVEL,
  normalizeRole,
  getHeroSpec,
  getAppearancesForRole,
  getAppearanceSpec,
  getWeaponSpec,
  getArmorSpec,
  getLevelInfoFromXp,
  getUpgradeCost,
  getWeaponUpgradeMult,
  getArmorUpgradeHpBonus,
  getSkillTreeForRole,
  computeSkillBonuses,
} from "/shared/EquipmentCatalog.js";

const sfx = new SoundEngine();
window.addEventListener("pointerdown", () => sfx.unlock(), { once: false });
window.addEventListener("keydown", () => sfx.unlock(), { once: false });

const viewport = document.getElementById("viewport");

// Step 1: Email Auth Elements
const authOverlay = document.getElementById("auth-overlay");
const tabLogin = document.getElementById("tab-login");
const tabRegister = document.getElementById("tab-register");
const rowRegName = document.getElementById("row-reg-name");
const authForm = document.getElementById("auth-form");
const authName = document.getElementById("auth-name");
const authEmail = document.getElementById("auth-email");
const authPassword = document.getElementById("auth-password");
const authStatus = document.getElementById("auth-status");
const btnAuthSubmit = document.getElementById("btn-auth-submit");
const btnGuestPlay = document.getElementById("btn-guest-play");
const landingOnlineText = document.getElementById("landing-online-text");
const landingSceneCaption = document.getElementById("landing-scene-caption");
const landingSceneBtns = Array.from(document.querySelectorAll(".reel-btn"));

// Step 2: 3D Character Select Stage Elements
const charSelectScreen = document.getElementById("charselect-screen");
const csUserName = document.getElementById("cs-user-name");
const csUserMeta = document.getElementById("cs-user-meta");
const csRoleDesc = document.getElementById("cs-role-desc");
const csHeroBtns = Array.from(document.querySelectorAll(".cs-hero-btn"));
const csAppearanceRow = document.getElementById("cs-appearance-row");
const csLiveRooms = document.getElementById("cs-live-rooms");
const btnLogoutUser = document.getElementById("btn-logout-user");
const lobbyStatus = document.getElementById("lobby-status");
const inputName = document.getElementById("input-name");
const inputRoom = document.getElementById("input-room");
const chkFresh = document.getElementById("chk-fresh");
const selectQuality = document.getElementById("select-quality");
const btnJoin = document.getElementById("btn-join");

// HUD & Modals
const hud = document.getElementById("hud");
const hudZoneName = document.getElementById("hud-zone-name");
const hudMissionTitle = document.getElementById("hud-mission-title");
const hudMission = document.getElementById("hud-mission");
const compassStrip = document.getElementById("compass-strip");
const compassDist = document.getElementById("compass-dist");
const mapGuideCard = document.getElementById("map-guide-card");
const mapGuideText = document.getElementById("map-guide-text");
const btnGuideClose = document.getElementById("btn-guide-close");
const btnContextLabel = document.getElementById("btn-context-label");
const btnContextIco = document.getElementById("btn-context-ico");
const hudRoom = document.getElementById("hud-room");
const hudWave = document.getElementById("hud-wave");
const hudWorldDot = document.getElementById("hud-world-dot");
const hudParty = document.getElementById("hud-party");
const hudBanner = document.getElementById("hud-banner");
const hudFps = document.getElementById("hud-fps");
const contextPrompt = document.getElementById("context-prompt");
const btnMap = document.getElementById("btn-map");
const btnArena = document.getElementById("btn-arena");
const btnSound = document.getElementById("btn-sound");
const btnFullscreen = document.getElementById("btn-fullscreen");
const btnCamReset = document.getElementById("btn-cam-reset");
const rotateOverlay = document.getElementById("rotate-overlay");
const btnRotateDismiss = document.getElementById("btn-rotate-dismiss");
const bossBar = document.getElementById("boss-bar");
const bossFill = document.getElementById("boss-fill");
const bossTag = document.getElementById("boss-tag");
const victoryModal = document.getElementById("victory-modal");
const btnVictoryClose = document.getElementById("btn-victory-close");
const btnShadow = document.getElementById("btn-shadow");
const btnHeal = document.getElementById("btn-heal");
const btnTouchToggle = document.getElementById("btn-touch-toggle");
const btnHint = document.getElementById("btn-hint");
const btnResetPuzzle = document.getElementById("btn-reset-puzzle");
const btnQuality = document.getElementById("btn-quality");

const minimapCard = document.getElementById("minimap-card");
const minimapCanvas = document.getElementById("minimap-canvas");
const minimapCtx = minimapCanvas.getContext("2d");

const worldmapModal = document.getElementById("worldmap-modal");
const hudFamilyLv = document.getElementById("hud-family-lv");
const btnCollection = document.getElementById("btn-collection");
const collectionModal = document.getElementById("collection-modal");
const btnColClose = document.getElementById("btn-col-close");
const colLvBadge = document.getElementById("col-lv-badge");
const colXpFill = document.getElementById("col-xp-fill");
const colXpText = document.getElementById("col-xp-text");
const colShardsBadge = document.getElementById("col-shards-badge");
const colSpBadge = document.getElementById("col-sp-badge");
const colPreviewCanvas = document.getElementById("col-preview-canvas");
const colStatSummary = document.getElementById("col-stat-summary");
const colTabContent = document.getElementById("col-tab-content");
const colTabBtns = Array.from(document.querySelectorAll(".col-tab"));
const worldmapCanvas = document.getElementById("worldmap-canvas");
const worldmapCtx = worldmapCanvas.getContext("2d");
const wmChapterList = document.getElementById("wm-chapter-list");
const btnWmClose = document.getElementById("btn-wm-close");

const btnChatToggle = document.getElementById("btn-chat-toggle");
const chatDrawer = document.getElementById("chat-drawer");
const chatLog = document.getElementById("chat-log");
const quickChatBtns = Array.from(document.querySelectorAll(".qchat-btn"));

const keypadModal = document.getElementById("keypad-modal");
const keypadDisplay = document.getElementById("keypad-display");
const keypadGrid = document.getElementById("keypad-grid");
const btnKeypadClose = document.getElementById("btn-keypad-close");

const quizModal = document.getElementById("quiz-modal");
const quizSubject = document.getElementById("quiz-subject");
const quizProgress = document.getElementById("quiz-progress");
const quizRoleTitle = document.getElementById("quiz-role-title");
const quizRoleDesc = document.getElementById("quiz-role-desc");
const quizQuestionBox = document.getElementById("quiz-question-box");
const quizOptionsBox = document.getElementById("quiz-options-box");
const quizFeedbackBox = document.getElementById("quiz-feedback-box");
const btnQuizClose = document.getElementById("btn-quiz-close");

const touchControls = document.getElementById("touch-controls");
const joyZone = document.getElementById("joy-zone");
const joyKnob = document.getElementById("joy-knob");
const btnTouchJump = document.getElementById("btn-touch-jump");
const btnTouchAttack = document.getElementById("btn-touch-attack");
const btnTouchCoop = document.getElementById("btn-touch-coop");
const btnTouchAction = document.getElementById("btn-touch-action");
const btnTouchBlock = document.getElementById("btn-touch-block");
const btnTouchShadow = document.getElementById("btn-touch-shadow");
const btnTouchHeal = document.getElementById("btn-touch-heal");

const params = new URLSearchParams(window.location.search);
let selectedRole = normalizeRole(params.get("role") || "ayah");
let selectedAppearanceByRole = {
  ayah: "ayah_ksatria",
  ibu: "ibu_tabib",
  anak: "anak_penyihir",
  kakak: "kakak_pemanah",
};
if (params.get("appearance") && APPEARANCES[params.get("appearance")]) {
  const a = APPEARANCES[params.get("appearance")];
  selectedRole = a.role;
  selectedAppearanceByRole[a.role] = a.id;
}

// Langkah 1 (PERFORMA): Automatic Low Quality Detection for Mobile / Low-End Devices!
function detectDefaultQuality() {
  const forced = params.get("quality");
  if (forced === "low" || forced === "high") return forced;
  const isTouchMobile =
    navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) <= 920;
  const isNarrow = window.innerWidth <= 920;
  const lowCpu = (navigator.hardwareConcurrency || 8) <= 4;
  return isTouchMobile || isNarrow || lowCpu ? "low" : "high";
}

let qualityMode = detectDefaultQuality();
let userLockedQuality = params.has("quality");
let autoLowTriggered = !params.has("quality") && qualityMode === "low";
let lowFpsStreak = 0;
selectQuality.value = qualityMode;

let authMode = "login"; // "login" | "register"
let authToken = localStorage.getItem("aaa_player_token") || "";
let familyToken = localStorage.getItem("lbw_family_token") || "";
let currentUser = null;
let currentFamily = null;
let selectedSlotId = 1;
let inCharSelectStage = false;

const ROLE_COLORS = { ayah: "#f59e0b", ibu: "#34d399", anak: "#38bdf8", kakak: "#a78bfa", pemanah: "#a78bfa" };
const ROLE_LABELS = { ayah: "Ayah", ibu: "Ibu", anak: "Anak", kakak: "Kakak/Adik", pemanah: "Kakak/Adik" };
const ROLE_DESCRIPTIONS = Object.fromEntries(
  Object.entries(HERO_ROSTER).map(([k, v]) => [k, `${v.label} (${v.badge}): ${v.desc}`])
);

const CAMPAIGN_CHAPTERS = [
  {
    chapter: 1,
    zone: 1,
    title: "Bab 1 — Gerbang & Halaman Kuno",
    desc: "Kalahkan pengintai halaman, lalu dorong & tarik Balok Batu + Drum Kayu ke Pelat Gerbang.",
  },
  {
    chapter: 2,
    zone: 2,
    title: "Bab 2 — Aula Pilar & Sinar Cermin",
    desc: "Satu pemain menahan Tuas agar jeruji turun & sinar Cermin 1 menembus ke Cermin 2 -> Kristal Fokus.",
  },
  {
    chapter: 3,
    zone: 3,
    title: "Bab 3 — Jurang Jembatan Bayang",
    desc: "Anak masuk Dunia Bayang (Q) untuk memandu Ayah menyeberangi jurang ke 2 Pelat Kembar.",
  },
  {
    chapter: 4,
    zone: 4,
    title: "Bab 4 — Pelataran Segel Dua Dunia",
    desc: "Kalahkan pasukan elit pelataran & pecahkan Kunci 3 Angka gabungan Cahaya, Bayang, dan Kristal.",
  },
  {
    chapter: 5,
    zone: 5,
    title: "Bab 5 — Segel Ilmu Pintu Bos",
    desc: "Buka 2 Segel Soal Pelajaran bersama keluarga (satu membaca soal, yang lain menjawab).",
  },
  {
    chapter: 6,
    zone: 6,
    title: "Bab 6 — Singgasana Bos & Kristal Cahaya",
    desc: "Kalahkan Panglima Kabut Kuno (2 Fase) & pulihkan Kristal Cahaya Kuil!",
  },
];

// --- RENDERER & SCENE (Always MSAA antialias + crisp Retina DPR for sharp colorful 3D!) ---
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityMode === "high" ? 1.65 : 1.3));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = qualityMode === "high";
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.16;
viewport.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.25, 150);
camera.position.set(0, 3.2, 27.2);
camera.lookAt(0, 1.35, 22.0);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(
  new UnrealBloomPass(
    new THREE.Vector2(Math.round(window.innerWidth * 0.5), Math.round(window.innerHeight * 0.5)),
    0.28,
    0.5,
    0.88
  )
);
composer.addPass(new OutputPass());

const vfx = new CombatVfxManager(scene);
const slashTrail = new SlashTrailVfx(scene);
const waypointArrow = new WaypointArrow3D(scene);
const tacticalArena = new DigimonTacticalArena(scene, camera, sfx);
const miniGameHub = new MiniGameHub(scene, sfx);
let hasReadCourtyardInscription = false;

const btnMiniGames = document.getElementById("btn-minigames");
btnMiniGames?.addEventListener("click", () => miniGameHub.open());
window.__OPEN_MINIGAMES__ = () => miniGameHub.open();

const btnRpgMode = document.getElementById("btn-rpg-mode");
const btnBgmQuick = document.getElementById("btn-bgm-quick");
const musicPickerPopover = document.getElementById("music-picker-popover");
const musicPickerList = document.getElementById("music-picker-list");
const wmMissionsContainer = document.getElementById("wm-missions-container");

function renderMusicPicker() {
  if (!musicPickerList) return;
  const activeId = sfx.getMusicPreset();
  musicPickerList.innerHTML = "";
  MUSIC_PRESETS.forEach((p) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mp-item" + (p.id === activeId ? " active" : "");
    b.innerHTML = `<strong>${p.name}</strong><small>${p.desc}</small>`;
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      sfx.setMusicPreset(p.id);
      if (btnBgmQuick) {
        btnBgmQuick.classList.toggle("active", p.id !== "mati");
        btnBgmQuick.textContent = p.id === "mati" ? "🔇 Mati" : "🎵 Musik";
      }
      renderMusicPicker();
      musicPickerPopover?.classList.add("hidden");
      showBanner(`Musik: ${p.name}`, 1.8);
    });
    musicPickerList.appendChild(b);
  });
}

btnRpgMode?.addEventListener("click", () => {
  const on = tacticalArena.toggleMode();
  btnRpgMode.classList.toggle("active", on);
  btnRpgMode.textContent = on ? "⚔️ RPG" : "⚡ Bebas";
  showBanner(
    on
      ? "Mode Tarung RPG Taktis (ala Digimon PS1 + Kontrol Bebas) Aktif!"
      : "Mode Aksi Bebas Aktif!",
    2.2
  );
});
window.addEventListener("keydown", (e) => {
  if (e.code === "KeyV" && room && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) {
    btnRpgMode?.click();
  }
});

btnBgmQuick?.addEventListener("click", (e) => {
  e.stopPropagation();
  if (!musicPickerPopover) return;
  const open = musicPickerPopover.classList.contains("hidden");
  if (open) renderMusicPicker();
  musicPickerPopover.classList.toggle("hidden", !open);
});
window.addEventListener("pointerdown", (e) => {
  if (musicPickerPopover && !musicPickerPopover.classList.contains("hidden") && !musicPickerPopover.contains(e.target) && e.target !== btnBgmQuick) {
    musicPickerPopover.classList.add("hidden");
  }
});

const selectServer = document.getElementById("select-server");
const joyWrap = document.getElementById("joy-wrap");
const btnFlipBlock = document.getElementById("btn-flip-block");
const inscriptionModal = document.getElementById("inscription-modal");
const inscSymbol = document.getElementById("insc-symbol");
const inscSub = document.getElementById("insc-sub");
const inscTitle = document.getElementById("insc-title");
const inscBody = document.getElementById("insc-body");
const btnInscClose = document.getElementById("btn-insc-close");
const pdSlotsLeft = document.getElementById("pd-slots-left");
const pdSlotsRight = document.getElementById("pd-slots-right");

selectServer?.addEventListener("change", () => {
  inputRoom.value = selectServer.value;
});
btnInscClose?.addEventListener("click", () => {
  inscriptionModal?.classList.add("hidden");
  hasReadCourtyardInscription = true;
});
btnFlipBlock?.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  e.stopPropagation();
  room?.send("flip_block");
});

let hallApi = null;
let puzzleApi = null;
let room = null;
const rigs = new Map();
const enemyRigs = new Map();
let camShakeTimer = 0;
let camShakeAmp = 0;
let bannerTimer = 0;
let localShadowDigit = null;
let keypadBuffer = "";

// --- LIVE 3D IN-ENGINE GAMEPLAY ATTRACT SHOW (LANDING PAGE MOTION!) ---
const attractGroup = new THREE.Group();
attractGroup.visible = false;
scene.add(attractGroup);

const ATTRACT_SCENES = [
  {
    caption: "Cuplikan Langsung 3D: Pertarungan Co-op 3 Pahlawan di Halaman Gerbang Kuno",
    focusZ: 18.5,
  },
  {
    caption: "Cuplikan Langsung 3D: Teka-Teki Sinar Cermin & Tangga Aula Pilar",
    focusZ: 1.5,
  },
  {
    caption: "Cuplikan Langsung 3D: Singgasana Bos Panglima Kabut Kuno & Kristal Cahaya",
    focusZ: -48.5,
  },
];

let attractBuilt = false;
let attractSceneIdx = 0;
let attractSceneTimer = 0;
let attractPinnedTimer = 0;
let attractBeatTimer = 0;
let attractBeatStep = 0;
const attractMouse = { x: 0, y: 0, tx: 0, ty: 0 };
const attractActors = {
  courtyardHeroes: [],
  courtyardEnemies: [],
  hallHeroes: [],
  bossHeroes: [],
  bossRig: null,
};

window.addEventListener("pointermove", (e) => {
  if (room || inCharSelectStage) return;
  attractMouse.tx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
  attractMouse.ty = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
});

function setAttractScene(idx, manualPin = false) {
  attractSceneIdx = ((idx % ATTRACT_SCENES.length) + ATTRACT_SCENES.length) % ATTRACT_SCENES.length;
  attractSceneTimer = 0;
  if (manualPin) attractPinnedTimer = 14.0;
  if (attractSceneIdx === 1) {
    hallApi?.ensureAreaLoaded?.(2);
    puzzleApi?.ensureAreaLoaded?.(2);
  } else if (attractSceneIdx === 2) {
    puzzleApi?.ensureAreaLoaded?.(4);
    puzzleApi?.ensureAreaLoaded?.(5);
  }
  if (landingSceneCaption) {
    landingSceneCaption.textContent = ATTRACT_SCENES[attractSceneIdx].caption;
  }
  landingSceneBtns.forEach((btn) => {
    const active = Number(btn.dataset.scene) === attractSceneIdx;
    btn.classList.remove("active");
    if (active) {
      // Force CSS progress bar transition restart
      void btn.offsetWidth;
      btn.classList.add("active");
    }
  });
}

landingSceneBtns.forEach((btn) => {
  btn.addEventListener("click", () => setAttractScene(Number(btn.dataset.scene) || 0, true));
});

function spawnAttractHero(role, name, x, y, z, yaw) {
  const rig = new CharacterRig(role, name, false);
  rig.root.position.set(x, y, z);
  rig.model.rotation.y = yaw;
  rig.serverPos.set(x, y, z);
  rig.serverYaw = yaw;
  rig.initialized = true;
  rig.plate.sprite.visible = false;
  attractGroup.add(rig.root);
  return { rig, baseX: x, baseY: y, baseZ: z, baseYaw: yaw, role };
}

function spawnAttractEnemy(id, kind, x, y, z, yaw) {
  const state = { id, kind, x, y, z, yaw, hp: 100, maxHp: 100, anim: "idle" };
  const erig = new EnemyRig(state);
  erig.plate.sprite.visible = false;
  attractGroup.add(erig.root);
  return { erig, state, baseX: x, baseY: y, baseZ: z, baseYaw: yaw };
}

function buildLandingAttractShow() {
  if (attractBuilt) return;
  attractBuilt = true;

  // Scene 0: Courtyard Live Co-op Battle (shifted slightly left so clear beside right login panel!)
  attractActors.courtyardHeroes.push(
    spawnAttractHero("ayah", "Ayah", -2.3, 0.15, 19.6, Math.PI * 0.88),
    spawnAttractHero("anak", "Anak", -4.1, 0.15, 20.5, Math.PI * 0.78),
    spawnAttractHero("pemanah", "Pemanah", -0.5, 0.15, 20.8, Math.PI * 0.96)
  );
  attractActors.courtyardEnemies.push(
    spawnAttractEnemy("att_w1", "warrior", -1.9, 0.15, 17.5, 0.12),
    spawnAttractEnemy("att_m1", "mage", -3.8, 0.15, 17.0, 0.35)
  );

  // Scene 1: Pillared Hall Heroes Ascending & Activating Mirror Light
  attractActors.hallHeroes.push(
    spawnAttractHero("ayah", "Ayah", -2.6, 0.15, 3.0, 0.45),
    spawnAttractHero("anak", "Anak", -0.6, 1.35, -3.5, Math.PI),
    spawnAttractHero("pemanah", "Pemanah", 3.4, 0.15, 4.1, -0.5)
  );
  attractActors.hallHeroes[1].rig.applyShadowVisual(true);

  // Scene 2: Boss Sanctum Showdown vs Giant Panglima Kabut Kuno
  attractActors.bossHeroes.push(
    spawnAttractHero("ayah", "Ayah", -2.1, 4.15, -47.4, Math.PI * 0.92),
    spawnAttractHero("anak", "Anak", 0.0, 4.15, -46.8, Math.PI),
    spawnAttractHero("pemanah", "Pemanah", 2.1, 4.15, -47.5, -Math.PI * 0.92)
  );
  attractActors.bossRig = spawnAttractEnemy("att_boss", "boss", -0.3, 4.15, -51.0, 0.05);

  attractGroup.visible = true;
  setAttractScene(0, false);
}

function updateLandingAttractShow(dt, elapsed) {
  if (!attractBuilt || !attractGroup.visible) return;

  attractMouse.x += (attractMouse.tx - attractMouse.x) * Math.min(1, 4 * dt);
  attractMouse.y += (attractMouse.ty - attractMouse.y) * Math.min(1, 4 * dt);

  if (attractPinnedTimer > 0) {
    attractPinnedTimer -= dt;
  } else {
    attractSceneTimer += dt;
    if (attractSceneTimer >= 8.5) {
      setAttractScene(attractSceneIdx + 1, false);
    }
  }

  // Choreographed live combat & VFX beats every 0.72s!
  attractBeatTimer -= dt;
  if (attractBeatTimer <= 0) {
    attractBeatTimer = 0.72;
    attractBeatStep = (attractBeatStep + 1) % 6;

    if (attractSceneIdx === 0) {
      const ayah = attractActors.courtyardHeroes[0];
      const anak = attractActors.courtyardHeroes[1];
      const pem = attractActors.courtyardHeroes[2];
      const war = attractActors.courtyardEnemies[0];
      const mag = attractActors.courtyardEnemies[1];

      if (attractBeatStep % 3 === 0) {
        const combo = (attractBeatStep % 3) + 1;
        ayah.rig.transitionAnim(`attack${combo}`);
        vfx.spawnSlashArc(ayah.rig.root.position.x, 0.18, ayah.rig.root.position.z, ayah.rig.serverYaw, "ayah", combo);
        vfx.spawnHitSpark(war.erig.root.position.x, 1.15, war.erig.root.position.z, 2);
        war.state.anim = "hit";
        war.erig.syncServerState(war.state);
      } else if (attractBeatStep % 3 === 1) {
        anak.rig.transitionAnim("attack2");
        pem.rig.transitionAnim("attack1");
        vfx.spawnSlashArc(anak.rig.root.position.x, 0.2, anak.rig.root.position.z, anak.rig.serverYaw, "anak", 2);
        vfx.spawnHitSpark(mag.erig.root.position.x, 1.15, mag.erig.root.position.z, 3);
        war.state.anim = "attack";
        war.erig.syncServerState(war.state);
      } else {
        vfx.spawnCoopBlast(-2.3, 0.35, 18.8, [
          ayah.rig.root.position,
          anak.rig.root.position,
          pem.rig.root.position,
        ]);
        mag.state.anim = "attack";
        mag.erig.syncServerState(mag.state);
      }
    } else if (attractSceneIdx === 1) {
      const h0 = attractActors.hallHeroes[0];
      const h1 = attractActors.hallHeroes[1];
      h0.rig.transitionAnim(attractBeatStep % 2 === 0 ? "attack1" : "idle");
      h1.rig.transitionAnim("run");
      if (attractBeatStep % 2 === 0) {
        vfx.spawnHitSpark(-3.6, 1.2, 2.7, 3);
      }
    } else if (attractSceneIdx === 2 && attractActors.bossRig) {
      const boss = attractActors.bossRig;
      const bAyah = attractActors.bossHeroes[0];
      const bAnak = attractActors.bossHeroes[1];
      if (attractBeatStep % 3 === 0) {
        boss.state.anim = "attack";
        boss.erig.syncServerState(boss.state);
        vfx.spawnBossTelegraph(boss.baseX, 4.22, boss.baseZ, 3.6);
      } else if (attractBeatStep % 3 === 1) {
        vfx.spawnBossSlamWave(boss.baseX, 4.25, boss.baseZ);
        bAyah.rig.transitionAnim("attack3");
        vfx.spawnSlashArc(bAyah.rig.root.position.x, 4.2, bAyah.rig.root.position.z, bAyah.rig.serverYaw, "ayah", 3);
      } else {
        boss.state.anim = "hit";
        boss.erig.syncServerState(boss.state);
        bAnak.rig.applyShadowVisual(true);
        bAnak.rig.transitionAnim("coop_cast");
        vfx.spawnHitSpark(boss.baseX, 5.4, boss.baseZ, 3);
      }
    }
  }

  // Smooth lively footwork & bobbing so characters visibly move across the floor!
  attractActors.courtyardHeroes.forEach((h, i) => {
    const phase = elapsed * 1.55 + i * 2.1;
    const ox = Math.sin(phase) * 0.65;
    const oz = Math.cos(phase * 1.2) * 0.45;
    h.rig.serverPos.set(h.baseX + ox, h.baseY, h.baseZ + oz);
    h.rig.currentSpeed = 3.6;
    if (h.rig.currentAnim === "idle") h.rig.transitionAnim("run");
    h.rig.update(dt, elapsed);
  });
  attractActors.courtyardEnemies.forEach((e, i) => {
    const phase = elapsed * 1.3 + i * 2.6;
    e.state.x = e.baseX + Math.cos(phase) * 0.45;
    e.state.z = e.baseZ + Math.sin(phase) * 0.35;
    e.erig.targetPos.set(e.state.x, e.state.y, e.state.z);
    e.erig.update(dt);
  });

  // Scene 1: Anak runs smoothly up and down the grand hall stairs!
  attractActors.hallHeroes.forEach((h, i) => {
    if (i === 1) {
      const t = (Math.sin(elapsed * 0.95) + 1) * 0.5; // 0..1 along stairs
      const sz = THREE.MathUtils.lerp(0.6, -6.2, t);
      const sy = THREE.MathUtils.lerp(0.15, 3.6, t);
      h.rig.serverPos.set(-0.4 + Math.sin(elapsed * 2) * 0.3, sy, sz);
      h.rig.serverYaw = Math.cos(elapsed * 0.95) >= 0 ? Math.PI : 0;
      h.rig.currentSpeed = 5.4;
      h.rig.transitionAnim("run");
    }
    h.rig.update(dt, elapsed);
  });

  // Scene 2: Boss Sanctum skirmish
  attractActors.bossHeroes.forEach((h, i) => {
    const phase = elapsed * 1.7 + i * 2.0;
    h.rig.serverPos.set(h.baseX + Math.sin(phase) * 0.7, h.baseY, h.baseZ + Math.cos(phase) * 0.4);
    h.rig.currentSpeed = 4.2;
    h.rig.update(dt, elapsed);
  });
  if (attractActors.bossRig) {
    attractActors.bossRig.erig.targetPos.set(
      attractActors.bossRig.baseX + Math.sin(elapsed * 0.9) * 0.55,
      4.15,
      attractActors.bossRig.baseZ + Math.cos(elapsed * 0.7) * 0.35
    );
    attractActors.bossRig.erig.update(dt);
  }
}

async function refreshLandingOnlineBadge() {
  try {
    const res = await fetch("/api/rooms");
    const data = await res.json();
    if (data.ok && Array.isArray(data.rooms) && landingOnlineText) {
      const playersOnline = data.rooms.reduce((acc, r) => acc + (r.playerCount || 0), 0);
      landingOnlineText.textContent =
        playersOnline > 0
          ? `Server Aktif · ${playersOnline} Pemain di ${data.rooms.length} Room`
          : "Server Kuil Aktif · 1–4 Pemain Asli Online";
    }
  } catch {}
}

// --- 3D INTERACTIVE CHARACTER SELECTION STAGE ---
const stageGroup = new THREE.Group();
stageGroup.visible = false;
scene.add(stageGroup);
const stagePreviewRigs = new Map(); // role -> { rig, hitBox, pedestal, baseZ }
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();

const RADAR_ROLE_COLORS = { ayah: "#ef4444", ibu: "#22c55e", anak: "#38bdf8", kakak: "#facc15" };
const ROLE_AVATAR_ICONS = { ayah: "⚔️", ibu: "✚", anak: "🌙", kakak: "🏹" };

let stageGlowTex = null;
let stageSpotlight = null;
let stageBeamCone = null;

function getAdditiveGlowTexture() {
  if (stageGlowTex) return stageGlowTex;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
  g.addColorStop(0, "rgba(255, 244, 196, 0.95)");
  g.addColorStop(0.42, "rgba(251, 191, 36, 0.55)");
  g.addColorStop(0.75, "rgba(245, 158, 11, 0.16)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = "rgba(255, 251, 235, 0.78)";
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();

  stageGlowTex = new THREE.CanvasTexture(c);
  return stageGlowTex;
}

function build3DCharacterSelectStage() {
  if (stagePreviewRigs.size > 0) return;

  stageSpotlight = new THREE.SpotLight(0xffe4a0, 4.5, 16, Math.PI / 5, 0.65, 1.2);
  stageSpotlight.position.set(0, 7.2, 23.0);
  stageGroup.add(stageSpotlight);
  stageGroup.add(stageSpotlight.target);

  stageBeamCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.35, 5.0, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe6a3,
      transparent: true,
      opacity: 0.065,
      side: THREE.FrontSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  stageBeamCone.position.set(0, 2.8, 22.6);
  stageGroup.add(stageBeamCone);

  const slots = [
    { role: "ayah", label: "Ayah", x: -3.05, z: 22.1, color: 0xf59e0b },
    { role: "ibu", label: "Ibu", x: -1.02, z: 22.45, color: 0x34d399 },
    { role: "anak", label: "Anak", x: 1.02, z: 22.45, color: 0x38bdf8 },
    { role: "kakak", label: "Kakak/Adik", x: 3.05, z: 22.1, color: 0xa78bfa },
  ];

  for (const s of slots) {
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.84, 0.98, 0.22, 24),
      new THREE.MeshStandardMaterial({ color: 0x4b4356, roughness: 0.62, metalness: 0.18 })
    );
    pedestal.position.set(s.x, 0.11, s.z);
    pedestal.receiveShadow = true;
    stageGroup.add(pedestal);

    const auraRing = new THREE.Mesh(
      new THREE.PlaneGeometry(2.55, 2.55).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: getAdditiveGlowTexture(),
        color: s.color,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    auraRing.position.set(s.x, 0.24, s.z);
    stageGroup.add(auraRing);

    const appId = selectedAppearanceByRole[s.role] || getHeroSpec(s.role).defaultAppearance;
    const rig = new CharacterRig(s.role, s.label, false, "", "", appId);
    rig.root.position.set(s.x, 0.22, s.z);
    rig.model.rotation.y = 0;
    rig.serverPos.set(s.x, 0.22, s.z);
    rig.serverYaw = 0;
    rig.initialized = true;
    rig.plate.sprite.visible = false;
    stageGroup.add(rig.root);

    const hitBox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 0.82, 2.5, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(s.x, 1.35, s.z);
    hitBox.userData.selectRole = s.role;
    stageGroup.add(hitBox);

    stagePreviewRigs.set(s.role, { rig, hitBox, auraRing, baseX: s.x, baseZ: s.z, color: s.color });
  }
  syncRoleSelection(selectedRole, false);
}

const selectedAcc = { head: "none", back: "none", aura: "aura_default", weapon: "" };
let activeAccTab = "head";
const csAccGrid = document.getElementById("cs-acc-grid");
const csAccTabs = Array.from(document.querySelectorAll(".cs-acc-tab"));

function renderAccessoryPicker() {
  if (!csAccGrid) return;
  csAccGrid.innerHTML = "";
  let list = [];
  if (activeAccTab === "head") {
    list = HEAD_ACCESSORIES.map((x) => ({
      id: x.id,
      name: x.name,
      color: x.color,
      svg: getHeadAccSvg(x.id),
    }));
  } else if (activeAccTab === "back") {
    list = BACK_ACCESSORIES.map((x) => ({
      id: x.id,
      name: x.name,
      color: x.color,
      svg: getBackAccSvg(x.id),
    }));
  } else if (activeAccTab === "aura") {
    list = COSMETIC_CLOAKS.map((x) => {
      const hex = "#" + (x.colorHex || 0xfde68a).toString(16).padStart(6, "0");
      return {
        id: x.id,
        name: x.name.split(" ")[0],
        color: hex,
        svg: getAuraSvg(hex, x.id),
      };
    });
  } else {
    const hero = getHeroSpec(selectedRole);
    if (!selectedAcc.weapon || !hero.weapons.some((w) => w.id === selectedAcc.weapon)) {
      selectedAcc.weapon = hero.defaultWeapon;
    }
    list = hero.weapons.map((w) => {
      const col = w.rarity === "legendaris" ? "#f59e0b" : w.rarity === "langka" ? "#3b82f6" : "#94a3b8";
      return {
        id: w.id,
        name: w.name.split(" ").slice(0, 2).join(" "),
        color: col,
        svg: getWeaponSvg(col),
      };
    });
  }
  const curVal = selectedAcc[activeAccTab];
  list.forEach((item) => {
    const b = document.createElement("button");
    b.type = "button";
    const isSel = item.id === curVal;
    b.className = "cs-pic-card" + (isSel ? " active" : "");
    b.title = item.name;
    b.innerHTML = `
      ${isSel ? '<span class="pic-check">✓</span>' : ""}
      <div class="pic-art">${item.svg}</div>
      <span class="pic-lbl">${item.name}</span>
    `;
    b.addEventListener("click", () => {
      selectedAcc[activeAccTab] = item.id;
      const entry = stagePreviewRigs.get(selectedRole);
      if (entry) {
        if (activeAccTab === "weapon") entry.rig.applyEquipment(selectedAcc.weapon, "");
        entry.rig.applyAccessories(selectedAcc.head, selectedAcc.back, selectedAcc.aura);
      }
      renderAccessoryPicker();
    });
    csAccGrid.appendChild(b);
  });
}

csAccTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    activeAccTab = tab.dataset.acctab || "head";
    csAccTabs.forEach((t) => t.classList.toggle("active", t === tab));
    renderAccessoryPicker();
  });
});

function renderAppearanceButtons(role) {
  if (!csAppearanceRow) return;
  const list = getAppearancesForRole(role);
  const activeId = selectedAppearanceByRole[role] || list[0]?.id;
  csAppearanceRow.innerHTML = "";
  const lbl = document.createElement("span");
  lbl.className = "cs-app-label";
  lbl.textContent = `Skin ${ROLE_LABELS[role]}:`;
  csAppearanceRow.appendChild(lbl);

  list.forEach((app) => {
    const isSel = app.id === activeId;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cs-skin-card" + (isSel ? " selected" : "");
    btn.dataset.appearance = app.id;
    btn.innerHTML = `
      ${isSel ? '<span class="pic-check">✓</span>' : ""}
      <div class="skin-art">${getSkinAvatarSvg(app.swatch, app.name)}</div>
      <span>${app.name}</span>
    `;
    btn.addEventListener("click", () => selectAppearanceForRole(role, app.id, true));
    csAppearanceRow.appendChild(btn);
  });
}

function selectAppearanceForRole(role, appId, playCheer = true) {
  const norm = normalizeRole(role);
  const spec = getAppearanceSpec(norm, appId);
  selectedAppearanceByRole[norm] = spec.id;

  const entry = stagePreviewRigs.get(norm);
  if (entry && entry.rig.appearanceId !== spec.id) {
    stageGroup.remove(entry.rig.root);
    entry.rig.dispose();
    const newRig = new CharacterRig(norm, ROLE_LABELS[norm], false, "", "", spec.id);
    const tz = norm === selectedRole ? entry.baseZ + 0.5 : entry.baseZ;
    newRig.root.position.set(entry.baseX, 0.22, tz);
    newRig.serverPos.set(entry.baseX, 0.22, tz);
    newRig.model.rotation.y = 0;
    newRig.serverYaw = 0;
    newRig.initialized = true;
    newRig.plate.sprite.visible = false;
    stageGroup.add(newRig.root);
    entry.rig = newRig;
  }

  renderAppearanceButtons(norm);
  if (playCheer && entry) {
    entry.rig.transitionAnim("coop_cast");
    setTimeout(() => {
      if (inCharSelectStage && entry.rig.currentAnim === "coop_cast") {
        entry.rig.transitionAnim("idle");
      }
    }, 900);
  }
}

function syncRoleSelection(role, playCheer = true) {
  selectedRole = normalizeRole(role);
  csHeroBtns.forEach((b) => b.classList.toggle("selected", b.dataset.role === selectedRole));
  csRoleDesc.textContent = ROLE_DESCRIPTIONS[selectedRole] || "";
  if (!inputName.dataset.edited) {
    inputName.value = currentUser?.name || ROLE_LABELS[selectedRole] || "Petualang";
  }

  renderAppearanceButtons(selectedRole);
  renderAccessoryPicker();

  stagePreviewRigs.forEach((entry, rKey) => {
    const isSel = rKey === selectedRole;
    entry.auraRing.visible = isSel;
    const tz = isSel ? entry.baseZ + 0.5 : entry.baseZ;
    entry.rig.serverPos.set(entry.baseX, 0.22, tz);
    if (isSel) {
      entry.auraRing.position.set(entry.baseX, 0.24, tz);
      if (stageSpotlight) {
        stageSpotlight.position.set(entry.baseX, 7.2, tz + 0.8);
        stageSpotlight.target.position.set(entry.baseX, 1.0, tz);
        stageSpotlight.color.setHex(entry.color || 0xffe4a0);
      }
      if (stageBeamCone) {
        stageBeamCone.position.set(entry.baseX, 2.8, tz);
        stageBeamCone.material.color.setHex(entry.color || 0xfde68a);
      }
    }
    if (isSel && playCheer) {
      entry.rig.transitionAnim("coop_cast");
      setTimeout(() => {
        if (inCharSelectStage && entry.rig.currentAnim === "coop_cast") {
          entry.rig.transitionAnim("idle");
        }
      }, 1100);
    }
  });
}

csHeroBtns.forEach((btn) => {
  btn.addEventListener("click", () => syncRoleSelection(btn.dataset.role, true));
});
inputName.addEventListener("input", () => (inputName.dataset.edited = "1"));

// Click directly on 3D character in viewport during Character Selection!
renderer.domElement.addEventListener("pointerdown", (e) => {
  if (inCharSelectStage && !room) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const targets = Array.from(stagePreviewRigs.values()).map((v) => v.hitBox);
    const hits = raycaster.intersectObjects(targets, false);
    if (hits.length > 0 && hits[0].object.userData.selectRole) {
      syncRoleSelection(hits[0].object.userData.selectRole, true);
    }
    return;
  }
});

// --- LANGKAH 6 (SIMPAN): KODE KELUARGA + PIN TER-HASH (TANPA EMAIL) + 3 SLOT + BACKUP ---
const csSlotBtns = Array.from(document.querySelectorAll(".cs-slot-btn"));
const selectChapter = document.getElementById("select-chapter");
const btnSlotNew = document.getElementById("btn-slot-new");
const btnBackupExport = document.getElementById("btn-backup-export");
const btnSaveShrine = document.getElementById("btn-save-shrine");
const btnCampfire = document.getElementById("btn-campfire");
const campfireModal = document.getElementById("campfire-modal");
const btnCfClose = document.getElementById("btn-cf-close");
const cfStatus = document.getElementById("cf-status");
const wmSideList = document.getElementById("wm-side-list");

function setAuthTab(mode) {
  authMode = mode;
  tabLogin.classList.toggle("active", mode === "login");
  tabRegister.classList.toggle("active", mode === "register");
  rowRegName.classList.toggle("hidden", mode === "login");
  btnAuthSubmit.textContent =
    mode === "login" ? "Masuk & Pilih Karakter 3D" : "Daftar Akun & Pilih Karakter 3D";
  authStatus.textContent = "";
}
tabLogin.addEventListener("click", () => setAuthTab("login"));
tabRegister.addEventListener("click", () => setAuthTab("register"));

function renderFamilySlotsUi() {
  const slots = currentFamily?.slots || {};
  csSlotBtns.forEach((btn) => {
    const sid = Number(btn.dataset.slot) || 1;
    const sData = slots[String(sid)];
    btn.classList.toggle("selected", sid === selectedSlotId);
    if (sData) {
      btn.textContent = `Slot ${sid} · Bab ${sData.chapter || 1} · Lv.${sData.familyLevel || 1}`;
    } else {
      btn.textContent = `Slot ${sid} · Kosong`;
    }
  });
  const activeSlot = slots[String(selectedSlotId)];
  if (currentFamily && csUserMeta) {
    csUserMeta.textContent = activeSlot
      ? `Slot ${selectedSlotId} · Lv.${activeSlot.familyLevel || 1} · Bab ${activeSlot.chapter || 1}`
      : `Slot ${selectedSlotId} · Baru`;
  }
}

csSlotBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    selectedSlotId = Number(btn.dataset.slot) || 1;
    renderFamilySlotsUi();
  });
});

btnSlotNew?.addEventListener("click", async () => {
  if (!familyToken) {
    if (chkFresh) chkFresh.checked = true;
    lobbyStatus.textContent = `Slot ${selectedSlotId} siap dimulai dari baru.`;
    return;
  }
  try {
    const ch = Number(selectChapter?.value) || 1;
    const res = await fetch("/api/family/slot/new", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + familyToken,
      },
      body: JSON.stringify({ slotId: selectedSlotId, chapter: ch }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Gagal membuat slot baru");
    currentFamily = data.family;
    renderFamilySlotsUi();
    lobbyStatus.textContent = `Slot ${selectedSlotId} diatur ulang ke Bab ${ch} (backup lama tersimpan otomatis).`;
  } catch (err) {
    lobbyStatus.textContent = err.message;
  }
});

btnBackupExport?.addEventListener("click", async () => {
  if (!familyToken) {
    lobbyStatus.textContent = "Masuk dengan Kode Keluarga terlebih dahulu untuk mengunduh Backup.";
    return;
  }
  try {
    const res = await fetch("/api/family/backup", {
      headers: { Authorization: "Bearer " + familyToken },
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Gagal membuat backup");
    const blob = new Blob([JSON.stringify(data.backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `backup_${currentFamily?.familyCode || "keluarga"}.json`;
    a.click();
    URL.revokeObjectURL(url);
    lobbyStatus.textContent = "Backup seluruh 3 slot & koleksi berhasil diunduh!";
  } catch (err) {
    lobbyStatus.textContent = err.message;
  }
});

async function enter3DCharacterSelect(userOrFamily) {
  if (userOrFamily?.familyCode) {
    currentFamily = userOrFamily;
    currentUser = {
      name: userOrFamily.familyName || userOrFamily.familyCode,
      email: userOrFamily.familyCode,
      preferredRole: "ayah",
      level: userOrFamily.slots?.[String(selectedSlotId)]?.familyLevel || 1,
      highestChapter: userOrFamily.slots?.[String(selectedSlotId)]?.chapter || 1,
      lastRoomCode: userOrFamily.familyCode,
    };
  } else {
    currentUser = userOrFamily;
  }
  attractGroup.visible = false;
  authOverlay.classList.add("hidden");
  charSelectScreen.classList.remove("hidden");
  inCharSelectStage = true;
  build3DCharacterSelectStage();
  stageGroup.visible = true;

  csUserName.textContent = currentFamily
    ? `${currentFamily.familyName} (${currentFamily.familyCode})`
    : `${currentUser.name}`;
  csUserMeta.textContent = `Lv.${currentUser.level || 1} · Bab ${currentUser.highestChapter || 1}`;
  inputName.value = currentUser.name;
  inputName.dataset.edited = "1";
  if (currentUser.lastRoomCode) inputRoom.value = currentUser.lastRoomCode;
  renderFamilySlotsUi();
  syncRoleSelection(currentUser.preferredRole || selectedRole, true);
  refreshLiveRoomsList();
}

async function refreshLiveRoomsList() {
  try {
    const res = await fetch("/api/rooms");
    const data = await res.json();
    const rooms = data.ok && Array.isArray(data.rooms) ? data.rooms : [];
    populateServerDropdown(selectServer, inputRoom, rooms, currentFamily?.familyCode || currentUser?.email || "");
    csLiveRooms.innerHTML = "";
    if (rooms.length > 0) {
      const lbl = document.createElement("span");
      lbl.textContent = "Server Aktif:";
      csLiveRooms.appendChild(lbl);
      rooms.forEach((r) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "live-room-chip";
        chip.textContent = `${r.roomCode} · Bab ${r.chapter} (${r.playerCount}/${r.maxClients || 4})`;
        chip.addEventListener("click", () => {
          inputRoom.value = r.roomCode;
          if (selectServer) {
            if (!Array.from(selectServer.options).some((o) => o.value === r.roomCode)) {
              const opt = document.createElement("option");
              opt.value = r.roomCode;
              opt.textContent = `Room ${r.roomCode} (${r.playerCount}/4)`;
              selectServer.appendChild(opt);
            }
            selectServer.value = r.roomCode;
          }
        });
        csLiveRooms.appendChild(chip);
      });
    }
  } catch {}
}

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authStatus.textContent = "Membuka Gerbang Keluarga...";
  btnAuthSubmit.disabled = true;
  try {
    const code = (authEmail.value || "KUIL01").trim().toUpperCase();
    const pin = (authPassword.value || "1234").trim() || "1234";
    const res = await fetch("/api/family/quick_enter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        familyCode: code,
        pin,
        familyName: authName.value || `Keluarga ${code}`,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Gagal memproses Kode Keluarga");
    familyToken = data.token;
    localStorage.setItem("lbw_family_token", familyToken);
    await enter3DCharacterSelect(data.family);
  } catch (err) {
    authStatus.textContent = err.message;
  } finally {
    btnAuthSubmit.disabled = false;
  }
});

btnLogoutUser.addEventListener("click", () => {
  authToken = "";
  familyToken = "";
  currentFamily = null;
  localStorage.removeItem("lbw_family_token");
  currentUser = null;
  localStorage.removeItem("aaa_player_token");
  inCharSelectStage = false;
  stageGroup.visible = false;
  buildLandingAttractShow();
  attractGroup.visible = true;
  charSelectScreen.classList.add("hidden");
  authOverlay.classList.remove("hidden");
});

btnGuestPlay?.addEventListener("click", async () => {
  await enter3DCharacterSelect({
    name: "Petualang",
    email: "Mode Tamu",
    preferredRole: "ayah",
    level: 1,
    highestChapter: 1,
    lastRoomCode: "KUIL01",
  });
});

// Touch Controls Visibility
let touchVisible =
  params.get("touch") === "1" ||
  "ontouchstart" in window ||
  navigator.maxTouchPoints > 0 ||
  window.innerWidth < 860;

function setTouchControlsVisible(vis) {
  touchVisible = Boolean(vis);
  if (room) touchControls.classList.remove("hidden");
  document.body.classList.toggle("touch-active", touchVisible);
  btnTouchToggle.classList.toggle("active", touchVisible);
}
btnTouchToggle.addEventListener("click", () => setTouchControlsVisible(!touchVisible));
window.addEventListener("resize", () => {
  if (window.innerWidth < 900 && !touchVisible) {
    setTouchControlsVisible(true);
  }
});

function showBanner(text, duration = 3.0) {
  hudBanner.textContent = text;
  hudBanner.classList.remove("hidden");
  bannerTimer = duration;
}

btnChatToggle.addEventListener("click", () => chatDrawer.classList.toggle("hidden"));

function appendChatLine(name, role, text) {
  const div = document.createElement("div");
  div.className = "chat-line";
  const strong = document.createElement("strong");
  strong.style.color = ROLE_COLORS[role] || "#f0be67";
  strong.textContent = `${name}: `;
  const span = document.createElement("span");
  span.textContent = text;
  div.append(strong, span);
  chatLog.appendChild(div);
  while (chatLog.children.length > 14) chatLog.removeChild(chatLog.firstChild);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function applyQuality(mode) {
  qualityMode = mode;
  const isHigh = mode === "high";
  renderer.shadowMap.enabled = isHigh;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isHigh ? 1.65 : 1.3));
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  hallApi?.setQuality(mode);
  btnQuality.textContent = isHigh ? "Tinggi" : "Rendah";
  selectQuality.value = mode;
}

btnQuality.addEventListener("click", () => {
  userLockedQuality = true;
  applyQuality(qualityMode === "high" ? "low" : "high");
});
btnSound.addEventListener("click", () => {
  const on = sfx.toggleMute();
  btnSound.textContent = on ? "🔊" : "🔇";
  btnSound.classList.toggle("active", on);
});
btnVictoryClose.addEventListener("click", () => victoryModal.classList.add("hidden"));
selectQuality.addEventListener("change", () => applyQuality(selectQuality.value));
btnHint.addEventListener("click", () => {
  mapGuideCard?.classList.remove("hidden");
  mapGuideCard?.classList.add("manual-open");
  room?.send("request_hint");
});
btnGuideClose?.addEventListener("click", () => {
  mapGuideCard?.classList.add("hidden");
  mapGuideCard?.classList.remove("manual-open");
});
btnResetPuzzle.addEventListener("click", () => room?.send("reset_puzzle"));
btnShadow.addEventListener("click", () => room?.send("toggle_shadow"));

// --- FULL WORLD MAP & MINIMAP RADAR ---
function toggleWorldMap() {
  if (!room) return;
  const open = worldmapModal.classList.contains("hidden");
  worldmapModal.classList.toggle("hidden", !open);
  if (open) renderWorldMapModal();
}
btnMap.addEventListener("click", toggleWorldMap);
minimapCard.addEventListener("click", toggleWorldMap);
btnWmClose.addEventListener("click", () => worldmapModal.classList.add("hidden"));

function getActiveObjectivePos(pz) {
  if (pz?.bossDoorOpen) return { x: 0, z: -54.0 };
  if (pz?.keypadSolved) return { x: 0, z: -38.0 };
  if (pz?.bridgeSolved) return { x: 0, z: -36.2 };
  if (pz?.northGateOpen) return { x: 0, z: -26.4 };
  if (pz?.courtyardGateOpen) return { x: 0, z: 1.6 };
  return { x: 0, z: 13.6 };
}

function drawCircularRadar(ctx, size) {
  const r = size / 2;
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(r, r, r - 1, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = "#202724";
  ctx.fillRect(0, 0, size, size);

  const myRig = room ? rigs.get(room.sessionId) : null;
  const cxWorld = myRig ? myRig.root.position.x : 0;
  const czWorld = myRig ? myRig.root.position.z : 20;
  const scale = size / 34;
  const toRx = (wx) => r + (wx - cxWorld) * scale;
  const toRy = (wz) => r + (wz - czWorld) * scale;

  ctx.fillStyle = "rgba(186, 165, 130, 0.28)";
  ctx.strokeStyle = "rgba(235, 187, 106, 0.45)";
  ctx.lineWidth = 1.2;
  const blocks = [
    [-12, 10.1, 24, 17.5],
    [-12, -14, 24, 24.1],
    [-6, -24.6, 12, 10.6],
    [-8, -39.8, 16, 15.2],
    [-10, -60.4, 20, 20.6],
  ];
  for (const [bx, bz, bw, bh] of blocks) {
    ctx.fillRect(toRx(bx), toRy(bz), bw * scale, bh * scale);
    ctx.strokeRect(toRx(bx), toRy(bz), bw * scale, bh * scale);
  }

  const obj = getActiveObjectivePos(room?.state?.puzzle);
  let ox = toRx(obj.x);
  let oy = toRy(obj.z);
  const od = Math.hypot(ox - r, oy - r);
  if (od > r - 10) {
    ox = r + ((ox - r) / od) * (r - 10);
    oy = r + ((oy - r) / od) * (r - 10);
  }
  ctx.fillStyle = "#fde047";
  ctx.font = "bold 12px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("★", ox, oy);

  enemyRigs.forEach((er) => {
    ctx.fillStyle = "#fb7185";
    ctx.beginPath();
    ctx.arc(toRx(er.root.position.x), toRy(er.root.position.z), 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  if (room) {
    room.state.players.forEach((p, id) => {
      const rig = rigs.get(id);
      const px = toRx(rig ? rig.root.position.x : p.x);
      const py = toRy(rig ? rig.root.position.z : p.z);
      ctx.fillStyle = RADAR_ROLE_COLORS[p.role] || "#f0be67";
      ctx.beginPath();
      ctx.arc(px, py, id === room.sessionId ? 4.8 : 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    });
  }
  ctx.restore();
}

function drawTempleMapCanvas(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#0d0b16";
  ctx.fillRect(0, 0, w, h);

  // World coordinates: X in [-13..+13], Z in [-61..+29] (North = top of map!)
  const toX = (wx) => ((wx + 13) / 26) * w;
  const toY = (wz) => ((wz - -61) / 90) * h;

  const pz = room?.state?.puzzle;

  const zones = [
    { label: "Z6: Singgasana Bos", minX: -10, maxX: 10, minZ: -60.4, maxZ: -39.8, open: pz?.bossDoorOpen, col: "#581c87" },
    { label: "Z5: Segel Ilmu", minX: -8, maxX: 8, minZ: -39.8, maxZ: -33, open: pz?.keypadSolved, col: "#4c1d95" },
    { label: "Z4: Pelataran Segel", minX: -8, maxX: 8, minZ: -33, maxZ: -24.6, open: pz?.bridgeSolved, col: "#1e3a5f" },
    { label: "Z3: Jurang Bayang", minX: -6, maxX: 6, minZ: -24.6, maxZ: -14, open: pz?.northGateOpen, col: "#0f2942" },
    { label: "Z2: Aula Pilar", minX: -12, maxX: 12, minZ: -14, maxZ: 10.1, open: pz?.courtyardGateOpen, col: "#2b2438" },
    { label: "Z1: Halaman Kuil", minX: -12, maxX: 12, minZ: 10.1, maxZ: 27.6, open: true, col: "#352c24" },
  ];

  for (const z of zones) {
    const x1 = toX(z.minX);
    const y1 = toY(z.minZ);
    const zw = toX(z.maxX) - x1;
    const zh = toY(z.maxZ) - y1;
    ctx.fillStyle = z.open ? z.col : "rgba(255,255,255,0.04)";
    ctx.strokeStyle = z.open ? "rgba(240,190,103,0.5)" : "rgba(255,255,255,0.14)";
    ctx.lineWidth = 1.5;
    ctx.fillRect(x1, y1, zw, zh);
    ctx.strokeRect(x1, y1, zw, zh);

    if (w > 200) {
      ctx.fillStyle = z.open ? "#f8dda4" : "#78716c";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(z.label, x1 + zw / 2, y1 + zh / 2 + 4);
    }
  }

  // Objective Star Pin
  let objZ = 13.6;
  if (pz?.bossDoorOpen) objZ = -54.0;
  else if (pz?.keypadSolved) objZ = -38.0;
  else if (pz?.bridgeSolved) objZ = -36.2;
  else if (pz?.northGateOpen) objZ = -26.4;
  else if (pz?.courtyardGateOpen) objZ = 1.6;

  ctx.fillStyle = "#fde047";
  ctx.beginPath();
  ctx.arc(toX(0), toY(objZ), w > 200 ? 6 : 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Enemy dots
  enemyRigs.forEach((er) => {
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(toX(er.root.position.x), toY(er.root.position.z), w > 200 ? 4 : 2.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Player pins
  if (room) {
    room.state.players.forEach((p, id) => {
      const rig = rigs.get(id);
      const px = rig ? rig.root.position.x : p.x;
      const pzPos = rig ? rig.root.position.z : p.z;
      ctx.fillStyle = ROLE_COLORS[p.role] || "#f0be67";
      ctx.beginPath();
      ctx.arc(toX(px), toY(pzPos), w > 200 ? 6 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });
  }
}

function renderWorldMapModal() {
  if (!room) return;
  renderFullSagaWorldModal({
    room,
    worldmapCanvas,
    worldmapCtx,
    wmMissionsContainer,
    rigs,
    enemyRigs,
    roleColors: RADAR_ROLE_COLORS,
    onClose: () => worldmapModal.classList.add("hidden"),
  });
}

// --- CO-OP EDUCATIONAL QUIZ SEAL UI ---
btnQuizClose.addEventListener("click", () => quizModal.classList.add("hidden"));

function renderQuizModal(qState) {
  quizModal.classList.remove("hidden");
  quizFeedbackBox.classList.add("hidden");
  quizSubject.textContent = qState.subject || "Pelajaran";
  quizProgress.textContent = `Segel ${qState.sealIndex} / ${qState.sealTotal}`;

  if (qState.role === "reader") {
    quizRoleTitle.textContent = `📖 Kamu Pembaca Soal!`;
    quizRoleDesc.textContent = `Bacakan soal di bawah ini dengan jelas kepada ${qState.answererName} (Penjawab):`;
  } else if (qState.role === "answerer") {
    quizRoleTitle.textContent = `✍️ Kamu Penjawab Segel!`;
    quizRoleDesc.textContent = `Dengarkan pertanyaan dari ${qState.readerName}, lalu klik jawaban yang tepat:`;
  } else if (qState.role === "both") {
    quizRoleTitle.textContent = `📖✍️ Segel Ilmu Pintu Bos`;
    quizRoleDesc.textContent = `Mode 1 layar (Saat bermain berdua/bertiga, tugas membaca & menjawab dibagi otomatis!):`;
  } else {
    quizRoleTitle.textContent = `👀 Menyaksikan Pembukaan Segel`;
    quizRoleDesc.textContent = `${qState.readerName} membaca soal & ${qState.answererName} menjawab.`;
  }

  if (qState.question) {
    quizQuestionBox.textContent = qState.question;
    quizQuestionBox.classList.remove("hidden");
  } else {
    quizQuestionBox.classList.add("hidden");
  }

  quizOptionsBox.innerHTML = "";
  if (Array.isArray(qState.options)) {
    quizOptionsBox.classList.remove("hidden");
    const letters = ["A", "B", "C", "D"];
    qState.options.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-opt-btn";
      btn.textContent = `${letters[idx]}. ${opt}`;
      btn.addEventListener("click", () => {
        room?.send("answer_seal_quiz", { choiceIndex: idx });
      });
      quizOptionsBox.appendChild(btn);
    });
  } else {
    quizOptionsBox.classList.add("hidden");
  }
}

// Child-Safe Quick Family Signals & Keypad handlers (no free-text chat!)
quickChatBtns.forEach((b) =>
  b.addEventListener("click", () => {
    room?.send("chat", { text: b.dataset.msg });
    chatDrawer.classList.add("hidden");
  })
);

function updateKeypadDisplay() {
  keypadDisplay.textContent = (keypadBuffer + "___").slice(0, 3).split("").join(" ");
}
keypadGrid.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  if (btn.dataset.d !== undefined) {
    if (keypadBuffer.length < 3) keypadBuffer += btn.dataset.d;
    updateKeypadDisplay();
  } else if (btn.dataset.action === "clear") {
    keypadBuffer = "";
    updateKeypadDisplay();
  } else if (btn.dataset.action === "submit" && room && keypadBuffer.length === 3) {
    room.send("submit_code", { code: keypadBuffer });
    keypadModal.classList.add("hidden");
    keypadBuffer = "";
    updateKeypadDisplay();
  }
});
btnKeypadClose.addEventListener("click", () => keypadModal.classList.add("hidden"));

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// --- INPUT & ZERO-DELAY ATTACK ---
const keys = new Set();
const touchState = {
  mx: 0,
  mz: 0,
  run: false,
  actionHeld: false,
  jumpQueued: false,
  coopQueued: false,
  interactQueued: false,
};
let jumpQueued = false;
let coopQueued = false;
let interactQueued = false;

function fireAttackImmediate() {
  if (!room) return;
  const myRig = rigs.get(room.sessionId);
  if (!myRig || myRig.downed) return;
  const mv = readRawMovement();
  let steerYaw = null;
  if (Math.hypot(mv.mx, mv.mz) > 0.1) {
    steerYaw = Math.atan2(mv.mx, mv.mz);
  } else {
    // Soft magnetic aim assist toward nearest nearby enemy (< 3.8m)
    let bestD = 3.8;
    enemyRigs.forEach((er) => {
      const dx = er.root.position.x - myRig.root.position.x;
      const dz = er.root.position.z - myRig.root.position.z;
      const d = Math.hypot(dx, dz);
      if (d < bestD) {
        bestD = d;
        steerYaw = Math.atan2(dx, dz);
      }
    });
  }
  const step = myRig.triggerLocalAttackImmediate(steerYaw);
  if (step > 0) {
    sfx.playAttack(myRig.role, step);
    vfx.spawnSlashArc(
      myRig.root.position.x,
      myRig.root.position.y,
      myRig.root.position.z,
      myRig.model.rotation.y,
      myRig.role,
      step
    );
    slashTrail.spawnSlash(
      myRig.root.position.x,
      myRig.root.position.y,
      myRig.root.position.z,
      myRig.model.rotation.y,
      myRig.role,
      step
    );
    room.send("attack_now", { yaw: myRig.model.rotation.y });
  }
}

window.addEventListener("keydown", (e) => {
  if (document.activeElement && document.activeElement.tagName === "INPUT") return;
  const isRepeat = keys.has(e.code);
  keys.add(e.code);
  if (e.code === "Space" && !isRepeat) {
    e.preventDefault();
    jumpQueued = true;
    sfx.playJump();
  } else if ((e.code === "KeyJ" || e.code === "Enter") && !isRepeat) {
    fireAttackImmediate();
  } else if ((e.code === "KeyE" || e.code === "KeyK") && !isRepeat) {
    coopQueued = true;
  } else if (e.code === "KeyG" && !isRepeat) {
    const meRig = room ? rigs.get(room.sessionId) : null;
    if (meRig && Math.hypot(-7.6 - meRig.root.position.x, 21.8 - meRig.root.position.z) <= 2.9) {
      room?.send("read_inscription");
    } else {
      interactQueued = true;
    }
  } else if (e.code === "KeyF" && !isRepeat) {
    const meRig = room ? rigs.get(room.sessionId) : null;
    const pz = room?.state?.puzzle;
    if (meRig && pz && !pz.blockSolved && Math.hypot(pz.blockX - meRig.root.position.x, pz.blockZ - meRig.root.position.z) <= 2.75) {
      room?.send("flip_block");
    }
  } else if ((e.code === "KeyQ" || e.code === "Tab") && !isRepeat) {
    e.preventDefault();
    room?.send("toggle_shadow");
  } else if (e.code === "KeyM" && !isRepeat) {
    toggleWorldMap();
  } else if (e.code === "KeyI" && !isRepeat) {
    toggleCollectionModal();
  } else if (e.code === "KeyP" && !isRepeat) {
    room?.send("save_shrine");
  } else if (e.code === "KeyC" && !isRepeat) {
    toggleCampfireModal();
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

// eFootball-Style Dynamic Floating Follow-Thumb Joystick!
const floatingJoy = initFloatingJoystick({
  joyWrap,
  joyZone,
  joyKnob,
  touchState,
  isBlockedFn: () =>
    !room ||
    !keypadModal.classList.contains("hidden") ||
    !quizModal.classList.contains("hidden") ||
    !worldmapModal.classList.contains("hidden") ||
    (collectionModal && !collectionModal.classList.contains("hidden")) ||
    (campfireModal && !campfireModal.classList.contains("hidden")) ||
    (inscriptionModal && !inscriptionModal.classList.contains("hidden")),
});

btnTouchAttack.addEventListener("pointerdown", (e) => { e.preventDefault(); fireAttackImmediate(); });
btnTouchJump.addEventListener("pointerdown", (e) => { e.preventDefault(); touchState.jumpQueued = true; });
btnTouchCoop.addEventListener("pointerdown", (e) => { e.preventDefault(); touchState.coopQueued = true; });
btnArena?.addEventListener("click", () => {
  room?.send("start_gauntlet", { wave: 1, zone: "courtyard" });
});
btnTouchBlock?.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  touchState.blockHeld = true;
  btnTouchBlock.classList.add("active");
});
btnTouchBlock?.addEventListener("pointerup", () => {
  touchState.blockHeld = false;
  btnTouchBlock.classList.remove("active");
});
btnTouchBlock?.addEventListener("pointercancel", () => {
  touchState.blockHeld = false;
  btnTouchBlock.classList.remove("active");
});
btnTouchShadow.addEventListener("pointerdown", (e) => { e.preventDefault(); room?.send("toggle_shadow"); });
btnTouchHeal?.addEventListener("pointerdown", (e) => { e.preventDefault(); room?.send("cast_heal"); });
btnHeal?.addEventListener("click", () => room?.send("cast_heal"));
btnTouchAction.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  const meRig = room ? rigs.get(room.sessionId) : null;
  if (meRig && Math.hypot(-7.6 - meRig.root.position.x, 21.8 - meRig.root.position.z) <= 2.9) {
    room?.send("read_inscription");
    return;
  }
  touchState.actionHeld = true;
  touchState.interactQueued = true;
  btnTouchAction.classList.add("active");
});
btnTouchAction.addEventListener("pointerup", () => { touchState.actionHeld = false; btnTouchAction.classList.remove("active"); });
btnTouchAction.addEventListener("pointercancel", () => { touchState.actionHeld = false; btnTouchAction.classList.remove("active"); });

// --- PWA SERVICE WORKER, FULLSCREEN, LANDSCAPE PROMPT & NO-ZOOM/NO-SCROLL GUARDS ---
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}

let rotateDismissed = false;
function updateRotatePrompt() {
  if (!rotateOverlay) return;
  const isPortraitPhone =
    Boolean(room) &&
    !rotateDismissed &&
    window.innerHeight > window.innerWidth * 1.05 &&
    window.innerWidth <= 640;
  rotateOverlay.classList.toggle("hidden", !isPortraitPhone);
}
btnRotateDismiss?.addEventListener("click", () => {
  rotateDismissed = true;
  rotateOverlay?.classList.add("hidden");
});
window.addEventListener("resize", updateRotatePrompt);
window.addEventListener("orientationchange", updateRotatePrompt);

async function toggleFullscreenAndLandscape() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.();
      await screen.orientation?.lock?.("landscape").catch(() => {});
    } else {
      await document.exitFullscreen?.();
    }
  } catch {}
}
btnFullscreen?.addEventListener("click", toggleFullscreenAndLandscape);

// Block browser pinch-zoom & ctrl+wheel zoom so 3D camera zoom owns gestures
window.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
window.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey) e.preventDefault();
  },
  { passive: false }
);
renderer.domElement.addEventListener("contextmenu", (e) => e.preventDefault());

// --- PER-PLAYER 360° ORBIT & ZOOM CAMERA CONTROLS ---
const camOrbit = {
  yaw: 0, // 0 = looking North (-Z), full 360° continuous rotation!
  pitch: 0.48, // elevation angle (rad)
  zoom: 9.8, // distance from local hero (5.5m .. 16.5m)
};
const activeCamPointers = new Map();
let camPinchStartDist = 0;
let camPinchStartZoom = 9.8;
let mouseDragPointer = null;
let mouseDragMoved = 0;

function resetPlayerCamera() {
  const myRig = room ? rigs.get(room.sessionId) : null;
  // Snap camera directly behind YOUR character's current facing direction!
  if (myRig) {
    camOrbit.yaw = (myRig.model?.rotation?.y ?? myRig.serverYaw ?? Math.PI) + Math.PI;
  } else {
    camOrbit.yaw = 0;
  }
  camOrbit.pitch = 0.46;
  camOrbit.zoom = 9.4;
}
btnCamReset?.addEventListener("click", resetPlayerCamera);

let camTurnHold = 0; // -1 = rotate left, +1 = rotate right
const btnCamLeft = document.getElementById("btn-cam-left");
const btnCamRight = document.getElementById("btn-cam-right");
const btnCamBehind = document.getElementById("btn-cam-behind");
btnCamBehind?.addEventListener("click", resetPlayerCamera);
const bindCamHold = (btn, dir) => {
  if (!btn) return;
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    camTurnHold = dir;
    btn.classList.add("active");
    btn.setPointerCapture?.(e.pointerId);
  });
  const stop = () => {
    if (camTurnHold === dir) camTurnHold = 0;
    btn.classList.remove("active");
  };
  btn.addEventListener("pointerup", stop);
  btn.addEventListener("pointercancel", stop);
  btn.addEventListener("lostpointercapture", stop);
};
bindCamHold(btnCamLeft, 1);
bindCamHold(btnCamRight, -1);

window.__SET_CAMERA__ = (yaw, pitch, zoom) => {
  if (typeof yaw === "number") camOrbit.yaw = yaw;
  if (typeof pitch === "number") camOrbit.pitch = THREE.MathUtils.clamp(pitch, 0.16, 1.08);
  if (typeof zoom === "number") camOrbit.zoom = THREE.MathUtils.clamp(zoom, 5.5, 16.5);
  window.__CAMERA_STATE__ = { ...camOrbit, followLocal: Boolean(room) };
};

renderer.domElement.addEventListener(
  "wheel",
  (e) => {
    if (!room) return;
    e.preventDefault();
    camOrbit.zoom = THREE.MathUtils.clamp(camOrbit.zoom + e.deltaY * 0.008, 5.5, 16.5);
  },
  { passive: false }
);

renderer.domElement.addEventListener("pointerdown", (e) => {
  if (!room) return;
  if (
    floatingJoy.isPointerOwned(e.pointerId) ||
    !keypadModal.classList.contains("hidden") ||
    !quizModal.classList.contains("hidden") ||
    !worldmapModal.classList.contains("hidden") ||
    (collectionModal && !collectionModal.classList.contains("hidden")) ||
    (campfireModal && !campfireModal.classList.contains("hidden")) ||
    (inscriptionModal && !inscriptionModal.classList.contains("hidden"))
  ) {
    return;
  }
  renderer.domElement.setPointerCapture?.(e.pointerId);
  activeCamPointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType, btn: e.button });
  if (e.pointerType === "mouse" && (e.button === 2 || e.button === 0)) {
    mouseDragPointer = e.pointerId;
    mouseDragMoved = 0;
  }
  if (activeCamPointers.size === 2) {
    const pts = Array.from(activeCamPointers.values());
    camPinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    camPinchStartZoom = camOrbit.zoom;
  }
});

window.addEventListener("pointermove", (e) => {
  if (!room || !activeCamPointers.has(e.pointerId)) return;
  const prev = activeCamPointers.get(e.pointerId);
  const dx = e.clientX - prev.x;
  const dy = e.clientY - prev.y;
  prev.x = e.clientX;
  prev.y = e.clientY;

  if (activeCamPointers.size === 2) {
    const pts = Array.from(activeCamPointers.values());
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    if (camPinchStartDist > 12) {
      const ratio = camPinchStartDist / Math.max(12, dist);
      camOrbit.zoom = THREE.MathUtils.clamp(camPinchStartZoom * ratio, 5.5, 16.5);
    }
    return;
  }

  // Rotate 360° via touch drag OR mouse drag (smooth & independent per player!)
  if (e.pointerType === "touch" || e.pointerId === mouseDragPointer) {
    mouseDragMoved += Math.hypot(dx, dy);
    if (e.pointerType === "touch" || prev.btn === 2 || mouseDragMoved > 4) {
      camOrbit.yaw -= dx * 0.0085;
      camOrbit.pitch = THREE.MathUtils.clamp(camOrbit.pitch + dy * 0.006, 0.16, 1.08);
    }
  }
});

function clearCamPointer(e) {
  const prev = activeCamPointers.get(e.pointerId);
  // Quick left-click (< 6px drag) fires attack; dragging rotates camera without attacking!
  if (room && prev && e.pointerType === "mouse" && prev.btn === 0 && mouseDragMoved < 6) {
    fireAttackImmediate();
  }
  activeCamPointers.delete(e.pointerId);
  if (e.pointerId === mouseDragPointer) mouseDragPointer = null;
  if (activeCamPointers.size < 2) camPinchStartDist = 0;
}
window.addEventListener("pointerup", clearCamPointer);
window.addEventListener("pointercancel", clearCamPointer);

window.addEventListener("keydown", (e) => {
  if (e.code === "KeyH" && room) room.send("cast_heal");
});

function readRawMovement() {
  let rawX = 0;
  let rawZ = 0;
  if (keys.has("KeyA")) rawX -= 1;
  if (keys.has("KeyD")) rawX += 1;
  if (keys.has("KeyW")) rawZ -= 1;
  if (keys.has("KeyS")) rawZ += 1;
  if (Math.hypot(touchState.mx, touchState.mz) > 0.08) {
    rawX = touchState.mx;
    rawZ = touchState.mz;
  }

  // Rotate input vector by player's 360° camera yaw so Up/W always moves forward!
  const cosY = Math.cos(camOrbit.yaw);
  const sinY = Math.sin(camOrbit.yaw);
  const mx = rawX * cosY + rawZ * sinY;
  const mz = -rawX * sinY + rawZ * cosY;

  const run = keys.has("ShiftLeft") || keys.has("ShiftRight") || touchState.run;
  const grab = keys.has("KeyG") || touchState.actionHeld;
  const revive = keys.has("KeyF") || touchState.actionHeld;
  const block = keys.has("KeyK") || Boolean(touchState.blockHeld);
  return { mx, mz, run, grab, revive, block };
}

function consumeInputPacket() {
  const mv = readRawMovement();
  const jump = jumpQueued || touchState.jumpQueued;
  const coop = coopQueued || touchState.coopQueued;
  const interact = interactQueued || touchState.interactQueued;
  jumpQueued = false; coopQueued = false; interactQueued = false;
  touchState.jumpQueued = false; touchState.coopQueued = false; touchState.interactQueued = false;
  return { ...mv, jump, coop, interact };
}

function updateContextAndZoneHud() {
  if (!room) return;
  const myRig = rigs.get(room.sessionId);
  const pz = room.state.puzzle;
  if (!myRig || !pz) return;

  const x = myRig.root.position.x;
  const y = myRig.root.position.y;
  const z = myRig.root.position.z;
  const chap = pz.chapter || 1;

  if (z > 10.2) hudZoneName.textContent = `Bab ${chap} · Halaman Kuil`;
  else if (z > -14.0) hudZoneName.textContent = `Bab ${chap} · Aula Pilar`;
  else if (z > -24.8) hudZoneName.textContent = `Bab ${chap} · Jurang Bayang`;
  else if (z > -39.8) hudZoneName.textContent = `Bab ${chap} · Pelataran Segel`;
  else hudZoneName.textContent = `Bab 6 · Singgasana Bos`;

  let missionTitle = "Bab 1: Gerbang Pelataran Kuil";
  let missionSub = `Dorong Balok (${pz.blockSolved ? "✓" : "…"}) & Drum (${pz.drumSolved ? "✓" : "…"}) ke Pelat`;
  if (!pz.courtyardGateOpen) {
    missionTitle = "Bab 1: Gerbang Pelataran Kuil";
    missionSub = `Dorong Balok (${pz.blockSolved ? "✓" : "…"}) & Drum (${pz.drumSolved ? "✓" : "…"}) ke Pelat`;
  } else if (!pz.mirrorSolved) {
    missionTitle = "Bab 2: Aula Pilar & Sinar Cermin";
    missionSub = "Tahan Tuas agar sinar Cermin 1 tembus ke Kristal";
  } else if (!pz.bridgeSolved) {
    missionTitle = "Bab 3: Jurang Jembatan Bayang";
    missionSub = "Anak (Dunia Bayang) pandu tim ke 2 Pelat Kembar";
  } else if (!pz.keypadSolved) {
    missionTitle = "Bab 4: Pelataran Segel Dua Dunia";
    missionSub = "Buka Kunci 3 Angka di Gerbang Utara";
  } else if (!pz.bossDoorOpen) {
    missionTitle = "Bab 5: Segel Ilmu Pintu Bos";
    missionSub = `Jawab Soal Bersama (${pz.sealSolvedCount}/${pz.sealRequired}) [Tekan G]`;
  } else if (!pz.bossDefeated) {
    missionTitle = "Bab 6: Duel Panglima Kabut Kuno";
    missionSub = pz.bossShield
      ? "Pecahkan Perisai Bos dengan Dunia Bayang / Jurus Keluarga!"
      : "Kalahkan Panglima Kabut Kuno & Pasukannya!";
  } else {
    missionTitle = "✦ Kristal Cahaya Telah Pulih! ✦";
    missionSub = "Kemenangan Laskar Birrul Walidain";
  }

  if (hudMissionTitle) hudMissionTitle.textContent = missionTitle;
  hudMission.textContent = missionSub;
  if (mapGuideText) mapGuideText.textContent = `✦ ${missionSub}`;

  const obj = getActiveObjectivePos(pz);
  const distM = Math.max(1, Math.round(Math.hypot(obj.x - x, obj.z - z)));
  if (compassDist) compassDist.textContent = `${distM}m`;
  if (compassStrip) {
    const deg = (((-camOrbit.yaw * 180) / Math.PI) % 360 + 360) % 360;
    const nearest = Math.round(deg / 45) * 45 % 360;
    compassStrip.querySelectorAll("span").forEach((sp) => {
      sp.classList.toggle("active", Number(sp.dataset.dir) === nearest);
    });
  }

  let ctxLabel = "";
  let ctxIco = "📖";
  let downedNear = false;
  room.state.players.forEach((p, id) => {
    if (id !== room.sessionId && p.downed && Math.hypot(p.x - x, p.z - z) <= 3.0) downedNear = true;
  });

  const nearBlock = !pz.blockSolved && Math.hypot(pz.blockX - x, pz.blockZ - z) <= 2.55;
  btnFlipBlock?.classList.toggle("hidden", !nearBlock);

  if (downedNear) {
    ctxLabel = "Tolong Teman [F]";
    ctxIco = "💚";
  } else if (Math.hypot(-7.6 - x, 21.8 - z) <= 2.9) {
    ctxLabel = "Baca Prasasti Petunjuk [G]";
    ctxIco = "📖";
  } else if (nearBlock) {
    ctxLabel = "Tarik / Dorong Balok [G]";
    ctxIco = "📦";
  } else if (!pz.drumSolved && Math.hypot(pz.drumX - x, pz.drumZ - z) <= 2.25) {
    ctxLabel = "Tarik / Dorong Drum [G]";
    ctxIco = "🛢️";
  } else if (Math.hypot(-3.6 - x, 1.6 - z) <= 2.4 && y < 2) {
    ctxLabel = "Putar Cermin 1 [G]";
    ctxIco = "⚙️";
  } else if (Math.hypot(9.2 - x, 1.6 - z) <= 2.4 && y < 2) {
    ctxLabel = "Putar Cermin 2 [G]";
    ctxIco = "⚙️";
  } else if (Math.hypot(0 - x, -36.2 - z) <= 4.6 && y > 2.5) {
    ctxLabel = !pz.keypadSolved ? "Buka Kunci 3 Angka [G]" : !pz.bossDoorOpen ? "Baca Prasasti Segel [G]" : "";
    ctxIco = "📖";
  }

  btnTouchAction.classList.toggle("hidden", !ctxLabel);
  if (ctxLabel && btnContextLabel && btnContextIco) {
    btnContextLabel.textContent = ctxLabel;
    btnContextIco.textContent = ctxIco;
  }
  contextPrompt.classList.add("hidden");

  drawCircularRadar(minimapCtx, minimapCanvas.width);
}

function renderHudState() {
  if (!room) return;
  hudRoom.textContent = room.state.roomCode || "KUIL01";

  const me = room.state.players.get(room.sessionId);
  const inShadow = Boolean(me?.inShadow);
  const isShadowRole = Boolean(me && getHeroSpec(me.role).canShadow);
  const isHealerRole = Boolean(me && getHeroSpec(me.role).canHealSkill);

  btnShadow.classList.toggle("hidden", !isShadowRole);
  btnTouchShadow.classList.toggle("hidden", !isShadowRole);
  btnHeal?.classList.toggle("hidden", !isHealerRole);
  btnTouchHeal?.classList.toggle("hidden", !isHealerRole);
  if (btnHeal && isHealerRole) {
    btnHeal.textContent = me.healCooldown > 0 ? `💚 ${me.healCooldown}d` : "💚 Sembuh";
  }
  btnShadow.classList.toggle("active", inShadow);
  btnTouchShadow.classList.toggle("active", inShadow);
  btnShadow.textContent = inShadow ? "Cahaya (Q)" : "Bayang (Q)";
  hudWorldDot.classList.toggle("shadow", inShadow);

  hallApi?.setShadowMode(inShadow);
  puzzleApi?.setLocalShadowState(inShadow, localShadowDigit);

  const pz = room.state.puzzle;
  if (pz) {
    hallApi?.setCourtyardGateOpen(Boolean(pz.courtyardGateOpen));
    hallApi?.setNorthGateOpen(Boolean(pz.northGateOpen));
    puzzleApi?.syncPuzzleState(pz);

    // Boss HP Bar & Dynamic Music Atmosphere
    bossBar.classList.toggle("hidden", !pz.bossActive);
    if (pz.bossActive) {
      const pct = Math.max(0, Math.min(100, Math.round((pz.bossHp / Math.max(1, pz.bossMaxHp)) * 100)));
      bossFill.style.width = `${pct}%`;
      bossTag.textContent = pz.bossShield ? "PERISAI BAYANG!" : `Fase ${pz.bossPhase || 1}`;
      bossTag.classList.toggle("shielded", Boolean(pz.bossShield));
    }
    sfx.setAtmosphere(pz.bossActive ? "boss" : inShadow ? "shadow" : "light");
  }

  if (hudFamilyLv) {
    hudFamilyLv.textContent = `Lv.${room.state.familyLevel || 1} · ✨${room.state.lightShards ?? 0}`;
  }
  if (collectionModal && !collectionModal.classList.contains("hidden")) {
    renderCollectionModal();
  }

  if (hudWave) {
    const showWave = Boolean(room.state.arenaMode) || Boolean(pz?.bossActive);
    hudWave.classList.toggle("hidden", !showWave);
    if (showWave) {
      const w = room.state.wave || 1;
      hudWave.textContent =
        w >= 4 || pz?.bossActive
          ? `👑 Duel Bos & Anak Buah (${room.state.enemies.size})`
          : `⚔️ Gel ${w}/3 · Sisa ${room.state.waveRemaining ?? room.state.enemies.size}`;
    }
  }

  btnTouchCoop.classList.toggle("ready", (room.state.teamEnergy ?? 0) >= 100);

  hudParty.innerHTML = "";
  room.state.players.forEach((p, id) => {
    const row = document.createElement("div");
    row.className = "party-row-card" + (id === room.sessionId ? " me" : "") + (p.downed ? " downed" : "");

    const av = document.createElement("div");
    av.className = "party-avatar";
    av.style.background = RADAR_ROLE_COLORS[p.role] || ROLE_COLORS[p.role] || "#f0be67";
    av.textContent = ROLE_AVATAR_ICONS[p.role] || "★";

    const info = document.createElement("div");
    info.className = "party-info";
    const ratio = p.downed ? 0 : Math.max(0, Math.min(100, Math.round((p.hp / Math.max(1, p.maxHp)) * 100)));
    const barCol = p.downed ? "#facc15" : RADAR_ROLE_COLORS[p.role] || "#4ade80";
    info.innerHTML = `
      <div class="party-name-line">
        <span>${p.name}</span>
        <span>${p.downed ? "TOLONG" : `${p.hp}`}</span>
      </div>
      <div class="party-hp-track">
        <div class="party-hp-fill" style="width:${ratio}%;background:${barCol}"></div>
      </div>
    `;
    row.append(av, info);
    hudParty.appendChild(row);
  });
}

// --- COLYSEUS ROOM JOIN ---
async function joinTemple(name, role, roomCode, freshStart = false) {
  btnJoin.disabled = true;
  lobbyStatus.textContent = "Menghubungkan ke server kuil...";

  try {
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    const client = new window.Colyseus.Client(`${proto}://${window.location.host}`);
    const appearanceId =
      selectedAppearanceByRole[normalizeRole(role)] || getHeroSpec(role).defaultAppearance;
    const targetRoomCode =
      (selectServer?.value || roomCode || "KUIL01").trim().toUpperCase() || "KUIL01";
    const joinOpts = {
      name: name.trim() || ROLE_LABELS[normalizeRole(role)] || "Petualang",
      role: normalizeRole(role),
      appearanceId,
      headAccId: selectedAcc.head,
      backAccId: selectedAcc.back,
      cosmeticAuraId: selectedAcc.aura,
      weaponId: selectedAcc.weapon || undefined,
      roomCode: targetRoomCode,
      authToken,
      familyToken,
      slotId: selectedSlotId,
      startChapter: Number(selectChapter?.value) || null,
      freshStart,
    };
    try {
      room = await client.joinOrCreate("temple", joinOpts);
    } catch (firstErr) {
      // Automatic 1x retry for transient VPS restart / WebSocket hiccup
      lobbyStatus.textContent = "Menghubungkan ulang ke server kuil...";
      await new Promise((r) => setTimeout(r, 750));
      room = await client.joinOrCreate("temple", joinOpts);
    }

    inCharSelectStage = false;
    stageGroup.visible = false;
    attractGroup.visible = false;
    authOverlay.classList.add("hidden");
    charSelectScreen.classList.add("hidden");
    hud.classList.remove("hidden");
    setTouchControlsVisible(touchVisible);
    updateRotatePrompt();

    room.state.players.onAdd((player, sessionId) => {
      if (!rigs.has(sessionId)) {
        const rig = new CharacterRig(
          player.role,
          player.name,
          sessionId === room.sessionId,
          player.weaponId,
          player.armorId,
          player.appearanceId
        );
        rig.syncServerState(player);
        scene.add(rig.root);
        rigs.set(sessionId, rig);
      }
      renderHudState();
      player.onChange(() => {
        rigs.get(sessionId)?.syncServerState(player);
        if (sessionId === room.sessionId) renderHudState();
      });
    });

    room.state.players.onRemove((_player, sessionId) => {
      const rig = rigs.get(sessionId);
      if (rig) {
        scene.remove(rig.root);
        rig.dispose();
        rigs.delete(sessionId);
      }
      renderHudState();
    });

    room.state.enemies.onAdd((enemy, enemyId) => {
      if (!enemyRigs.has(enemyId)) {
        const erig = new EnemyRig(enemy);
        scene.add(erig.root);
        enemyRigs.set(enemyId, erig);
      }
      enemy.onChange(() => enemyRigs.get(enemyId)?.syncServerState(enemy));
    });

    room.state.enemies.onRemove((_enemy, enemyId) => {
      const erig = enemyRigs.get(enemyId);
      if (erig) {
        scene.remove(erig.root);
        erig.dispose();
        enemyRigs.delete(enemyId);
      }
    });

    room.state.projectiles.onAdd((proj) => {
      vfx.syncProjectile(proj);
      proj.onChange(() => vfx.syncProjectile(proj));
    });
    room.state.projectiles.onRemove((_proj, projId) => vfx.removeProjectile(projId));

    room.onMessage("shrine_saved", (data) => {
      sfx.playSaveChime();
      showBanner(data?.text || "Prasasti Cahaya: Progres & koleksi tersimpan!");
    });

    room.onMessage("hint_response", (data) => {
      if (mapGuideCard) {
        mapGuideCard.classList.remove("hidden");
        mapGuideCard.classList.add("manual-open");
      }
      if (mapGuideText && data?.text) mapGuideText.textContent = data.text;
      showBanner(data?.text || "Petunjuk teka-teki tersedia di Panduan Peta.");
    });

    room.onMessage("campfire_event", (data) => {
      sfx.playSaveChime();
      if (cfStatus && data?.text) cfStatus.textContent = data.text;
      showBanner(data?.text || "Api Unggun: HP & Energi Keluarga 100%!");
    });

    room.onMessage("open_inscription", (entry) => {
      if (!entry || !inscriptionModal) return;
      hasReadCourtyardInscription = true;
      if (inscSymbol) inscSymbol.textContent = entry.symbol || "☀";
      if (inscSub) inscSub.textContent = entry.subtitle || "Petunjuk Misi";
      if (inscTitle) inscTitle.textContent = entry.title || "Prasasti Kuno";
      if (inscBody) inscBody.textContent = entry.body || "";
      inscriptionModal.classList.remove("hidden");
      sfx.playSaveChime();
    });

    room.onMessage("block_flipped", (ev) => {
      sfx.playHit(false);
      vfx.spawnSmokeCloud(ev.x, 0.3, ev.z);
    });

    room.onMessage("shadow_secret", (data) => {
      if (data?.shadowDigit != null) localShadowDigit = data.shadowDigit;
      renderHudState();
    });

    room.onMessage("puzzle_notice", (data) => {
      if (data?.text) showBanner(data.text, 3.5);
    });

    room.onMessage("open_keypad", (data) => {
      if (!data?.bridgeSolved) {
        showBanner("Injak 2 Pelat Kembar bersama temanmu dulu!", 2.8);
        return;
      }
      keypadBuffer = "";
      updateKeypadDisplay();
      keypadModal.classList.remove("hidden");
    });

    room.onMessage("seal_quiz_state", (qState) => {
      renderQuizModal(qState);
    });

    room.onMessage("seal_quiz_feedback", (fb) => {
      quizFeedbackBox.classList.remove("hidden", "ok", "retry");
      if (fb.correct) {
        quizFeedbackBox.classList.add("ok");
        quizFeedbackBox.textContent = `✓ BENAR! ${fb.explanation}`;
        if (fb.bossDoorOpen) {
          showBanner("✦ SELURUH SEGEL ILMU TERBUKA! Pintu Ruang Bos Terbuka! ✦", 4.5);
          setTimeout(() => quizModal.classList.add("hidden"), 2800);
        }
      } else {
        quizFeedbackBox.classList.add("retry");
        quizFeedbackBox.textContent = fb.text;
      }
    });

    room.onMessage("room_closed_by_admin", (d) => {
      alert(d?.text || "Room ditutup oleh Admin.");
      window.location.reload();
    });

    room.onMessage("chat_msg", (msg) => {
      if (!msg) return;
      appendChatLine(msg.name, msg.role, msg.text);
      rigs.get(msg.senderId)?.showChatBubble(msg.text);
    });

    tacticalArena.bindRoom(room);
    miniGameHub.bindRoom(room);
    room.onMessage("combat_event", (ev) => {
      if (!ev) return;
      if (ev.type === "player_slash" && ev.playerId !== room.sessionId) {
        slashTrail.spawnSlash(ev.x, ev.y, ev.z, ev.yaw, ev.role, ev.comboStep || 1);
      } else if (ev.type === "hit") {
        sfx.playHit(ev.comboStep >= 3);
        vfx.spawnHitSpark(ev.x, ev.y, ev.z, ev.comboStep || 1);
        enemyRigs.get(ev.targetId)?.flashHit();
        tacticalArena.spawnPopup(
          ev.x,
          (ev.y || 1.0) + 0.65,
          ev.z,
          `-${ev.damage || (ev.comboStep >= 3 ? 24 : 16)}`,
          ev.comboStep >= 3 ? "crit" : "dmg"
        );
        if (ev.comboStep >= 3) {
          camShakeTimer = 0.12;
          camShakeAmp = 0.16;
        }
      } else if (ev.type === "smoke") {
        sfx.playSmoke();
        vfx.spawnSmokeCloud(ev.x, ev.y, ev.z);
      } else if (ev.type === "coop_blast") {
        sfx.playCoopBlast();
        const posList = (ev.participants || [])
          .map((id) => rigs.get(id)?.root?.position)
          .filter(Boolean);
        vfx.spawnCoopBlast(ev.x, ev.y, ev.z, posList);
        camShakeTimer = 0.24;
        camShakeAmp = 0.28;
        showBanner("✦ GELOMBANG CAHAYA KELUARGA! ✦", 2.2);
      } else if (ev.type === "coop_need_partner") {
        showBanner("Dekati temanmu untuk Jurus Gabungan (E)!", 1.8);
      } else if (ev.type === "player_downed") {
        showBanner(`${ev.name} jatuh! Dekati & tahan F / TOLONG!`, 2.8);
      } else if (ev.type === "player_revived") {
        sfx.playPuzzleSolved();
        vfx.spawnReviveBurst(ev.x, ev.y, ev.z);
        showBanner(`${ev.name} bangkit kembali!`, 2.0);
      } else if (ev.type === "heal_wave") {
        sfx.playPuzzleSolved();
        vfx.spawnHealWave(ev.x, ev.y, ev.z, 7.2);
        showBanner(`💚 ${ev.healerName} menyembuhkan tim (+${ev.amount} HP)!`, 2.2);
      } else if (ev.type === "block_hit") {
        sfx.playHit(false);
        vfx.spawnHitSpark(ev.x, ev.y, ev.z, 1);
      } else if (ev.type === "wave_start") {
        sfx.playBossTelegraph();
        showBanner(ev.text || `⚔️ Gelombang ${ev.wave} Dimulai!`, 2.6);
      } else if (ev.type === "puzzle_solved") {
        sfx.playPuzzleSolved();
        showBanner(`✦ ${ev.text} ✦`, 3.0);
      } else if (ev.type === "all_puzzles_solved") {
        sfx.playPuzzleSolved();
        showBanner(`✦ Kunci 3 Angka (${ev.code}) Terbuka! Lanjut Segel Ilmu Pintu Bos! ✦`, 3.8);
      } else if (ev.type === "boss_intro") {
        sfx.playBossTelegraph();
        showBanner(`⚔️ ${ev.name} Bangkit Menjaga Kristal Cahaya! ⚔️`, 3.5);
      } else if (ev.type === "boss_telegraph") {
        sfx.playBossTelegraph();
        vfx.spawnBossTelegraph(ev.x, ev.y, ev.z, ev.radius);
      } else if (ev.type === "boss_slam") {
        sfx.playHit(true);
        vfx.spawnBossSlamWave(ev.x, ev.y, ev.z);
        camShakeTimer = 0.22;
        camShakeAmp = 0.28;
      } else if (ev.type === "boss_phase2") {
        sfx.playBossTelegraph();
        showBanner("⚠️ FASE 2: Perisai Bayang Bos Aktif! Gunakan Dunia Bayang Anak (Q) atau Jurus Gabungan (E)!", 4.2);
      } else if (ev.type === "boss_shield_break") {
        sfx.playCoopBlast();
        vfx.spawnHitSpark(ev.x, ev.y, ev.z, 3);
        showBanner("✦ PERISAI BAYANG BOS HANCUR! Serang Sekarang! ✦", 3.0);
      } else if (ev.type === "boss_victory") {
        sfx.playVictory();
        vfx.spawnSmokeCloud(ev.x, ev.y, ev.z);
        vfx.spawnCoopBlast(0, 4.6, -56.8, []);
        setTimeout(() => victoryModal.classList.remove("hidden"), 1200);
      }
    });

    room.onStateChange(() => {
      room.state.players.forEach((p, id) => rigs.get(id)?.syncServerState(p));
      room.state.enemies.forEach((e, id) => enemyRigs.get(id)?.syncServerState(e));
      room.state.projectiles.forEach((pr) => vfx.syncProjectile(pr));
      renderHudState();
    });

    window.__GAME_READY__ = true;
    window.__ROOM__ = room;
  } catch (err) {
    console.error("Join failed:", err);
    lobbyStatus.textContent = "Gagal masuk room: " + (err?.message || err);
    btnJoin.disabled = false;
  }
}

btnJoin.addEventListener("click", () =>
  joinTemple(inputName.value, selectedRole, inputRoom.value, chkFresh.checked)
);

// --- CAMERA ---
const camTarget = new THREE.Vector3(0, 1.4, 22);
const camDesiredPos = new THREE.Vector3(0, 3.0, 27.2);

function updateSharedCamera(dt, elapsed) {
  if (inCharSelectStage && !room) {
    // Split-Stage RPG Hero Showcase: frame all 4 heroes close & clear beside the right Dossier (works on ultrawide & laptop!)
    const sway = Math.sin(elapsed * 0.45) * 0.14;
    const isPortrait = camera.aspect < 1.0;
    const focusEntry = stagePreviewRigs.get(selectedRole);
    const focusX = isPortrait && focusEntry ? focusEntry.baseX : 2.15;
    const camZ = isPortrait ? 26.8 : 31.8;
    const desiredStagePos = new THREE.Vector3(focusX + sway, 2.55, camZ);
    const desiredStageLook = new THREE.Vector3(focusX, 1.15, 22.3);
    if (camera.position.distanceTo(desiredStagePos) > 10) {
      camera.position.copy(desiredStagePos);
      camTarget.copy(desiredStageLook);
    } else {
      camera.position.lerp(desiredStagePos, 1 - Math.exp(-6 * dt));
      camTarget.lerp(desiredStageLook, 1 - Math.exp(-6 * dt));
    }
    camera.lookAt(camTarget);
    hallApi?.trackFocusZ(22.0);
    return;
  }

  if (rigs.size === 0) {
    // Cinematic Live 3D Gameplay Attract Camera (shifted right-to-left framing so clear beside right login panel!)
    const px = attractMouse.x * 0.9;
    const py = -attractMouse.y * 0.45;
    if (attractSceneIdx === 0) {
      hallApi?.trackFocusZ(19.0);
      puzzleApi?.trackFocusZ(19.0);
      const orbit = Math.sin(elapsed * 0.42) * 2.4;
      const desiredPos = new THREE.Vector3(-1.4 + orbit + px, 4.1 + py, 26.2);
      const desiredLook = new THREE.Vector3(-1.1, 1.15, 18.4);
      if (camera.position.distanceTo(desiredPos) > 16) {
        camera.position.copy(desiredPos);
        camTarget.copy(desiredLook);
      } else {
        camera.position.lerp(desiredPos, 1 - Math.exp(-3.5 * dt));
        camTarget.lerp(desiredLook, 1 - Math.exp(-4.5 * dt));
      }
      camera.lookAt(camTarget);
    } else if (attractSceneIdx === 1) {
      hallApi?.trackFocusZ(2.0);
      puzzleApi?.trackFocusZ(2.0);
      const glide = Math.sin(elapsed * 0.35) * 3.2;
      const desiredPos = new THREE.Vector3(-1.2 + glide + px, 5.4 + py, 9.6);
      const desiredLook = new THREE.Vector3(0.4, 1.85, -1.8);
      if (camera.position.distanceTo(desiredPos) > 16) {
        camera.position.copy(desiredPos);
        camTarget.copy(desiredLook);
      } else {
        camera.position.lerp(desiredPos, 1 - Math.exp(-3.2 * dt));
        camTarget.lerp(desiredLook, 1 - Math.exp(-4.2 * dt));
      }
      camera.lookAt(camTarget);
    } else {
      hallApi?.trackFocusZ(-47.5);
      puzzleApi?.trackFocusZ(-47.5);
      const sweep = Math.sin(elapsed * 0.4) * 2.2;
      const desiredPos = new THREE.Vector3(-0.6 + sweep + px, 7.6 + py, -41.4);
      const desiredLook = new THREE.Vector3(0.7, 5.5, -51.2);
      if (camera.position.distanceTo(desiredPos) > 18) {
        camera.position.copy(desiredPos);
        camTarget.copy(desiredLook);
      } else {
        camera.position.lerp(desiredPos, 1 - Math.exp(-3.2 * dt));
        camTarget.lerp(desiredLook, 1 - Math.exp(-4.2 * dt));
      }
      camera.lookAt(camTarget);
    }
    return;
  }

  // Langkah 2: Per-Player 360° Orbit + Zoom Camera centered on Local Player!
  let turnDir = camTurnHold;
  if (keys.has("ArrowLeft")) turnDir += 1;
  if (keys.has("ArrowRight")) turnDir -= 1;
  if (turnDir !== 0) {
    camOrbit.yaw += turnDir * dt * 2.25;
  }
  if (keys.has("ArrowUp")) {
    camOrbit.pitch = THREE.MathUtils.clamp(camOrbit.pitch - dt * 1.1, 0.16, 1.08);
  }
  if (keys.has("ArrowDown")) {
    camOrbit.pitch = THREE.MathUtils.clamp(camOrbit.pitch + dt * 1.1, 0.16, 1.08);
  }

  const myRig = (room && rigs.get(room.sessionId)) || rigs.values().next().value;
  if (!myRig) return;

  const p = myRig.root.position;
  hallApi?.trackFocusZ(p.z);
  puzzleApi?.trackFocusZ(p.z);

  const horizDist = Math.cos(camOrbit.pitch) * camOrbit.zoom;
  const vertOffset = Math.sin(camOrbit.pitch) * camOrbit.zoom;

  const desiredLook = new THREE.Vector3(p.x, p.y + 1.35, p.z);
  camDesiredPos.set(
    p.x + Math.sin(camOrbit.yaw) * horizDist,
    p.y + 1.35 + vertOffset,
    p.z + Math.cos(camOrbit.yaw) * horizDist
  );

  const smooth = 1 - Math.exp(-9.5 * dt);
  if (camera.position.distanceTo(camDesiredPos) > 20) {
    camTarget.copy(desiredLook);
    camera.position.copy(camDesiredPos);
  } else {
    camTarget.lerp(desiredLook, smooth);
    camera.position.lerp(camDesiredPos, smooth);
  }

  if (camShakeTimer > 0) {
    camShakeTimer = Math.max(0, camShakeTimer - dt);
    camera.position.x += (Math.random() - 0.5) * camShakeAmp;
    camera.position.y += (Math.random() - 0.5) * camShakeAmp;
  }

  camera.lookAt(camTarget);
  window.__CAMERA_STATE__ = {
    yaw: Number(camOrbit.yaw.toFixed(3)),
    pitch: Number(camOrbit.pitch.toFixed(3)),
    zoom: Number(camOrbit.zoom.toFixed(2)),
    followLocal: true,
    targetX: Number(p.x.toFixed(2)),
    targetZ: Number(p.z.toFixed(2)),
  };
}

// --- MAIN LOOP ---
let lastTime = performance.now();
let inputAccum = 0;
let hudAccum = 0;
let fpsFrames = 0;
let fpsLastStamp = performance.now();
let lastMeasuredFps = 60;

function publishPerfStats(curFps = lastMeasuredFps) {
  const hPerf = hallApi?.getPerfInfo?.() || { loadedAreas: [], visibleAreas: [], instancedMeshes: 0 };
  const pPerf = puzzleApi?.getPerfInfo?.() || { loadedAreas: [], visibleAreas: [], instancedMeshes: 0 };
  window.__PERF_STATS__ = {
    fps: curFps,
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    instancedMeshes: hPerf.instancedMeshes + pPerf.instancedMeshes,
    loadedAreas: Array.from(new Set([...hPerf.loadedAreas, ...pPerf.loadedAreas])).sort((a, b) => a - b),
    visibleAreas: Array.from(new Set([...hPerf.visibleAreas, ...pPerf.visibleAreas])).sort((a, b) => a - b),
    qualityMode,
    autoLowTriggered,
  };
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  const elapsed = now / 1000;

  if (inCharSelectStage && !room) {
    stagePreviewRigs.forEach((entry) => entry.rig.update(dt, elapsed));
  } else if (!room) {
    updateLandingAttractShow(dt, elapsed);
  }

  if (room) {
    const mv = readRawMovement();
    rigs.get(room.sessionId)?.predictLocalMovement(dt, mv.mx, mv.mz, mv.run, mv.grab);

    inputAccum += dt;
    if (
      inputAccum >= 1 / 45 ||
      jumpQueued ||
      coopQueued ||
      interactQueued ||
      touchState.jumpQueued ||
      touchState.coopQueued ||
      touchState.interactQueued
    ) {
      inputAccum = 0;
      room.send("input", consumeInputPacket());
    }

    hudAccum += dt;
    if (hudAccum >= 0.16) {
      hudAccum = 0;
      updateContextAndZoneHud();
    }
  }

  hallApi?.update(dt, elapsed);
  puzzleApi?.update(dt, elapsed);
  rigs.forEach((rig) => rig.update(dt, elapsed));
  enemyRigs.forEach((erig) => erig.update(dt));
  vfx.update(dt);
  slashTrail.update(dt);
  miniGameHub.update(elapsed);
  if (room) {
    const meRig = rigs.get(room.sessionId);
    waypointArrow.update(elapsed, meRig?.root?.position, room.state.puzzle, hasReadCourtyardInscription);
    tacticalArena.update(dt, elapsed, meRig, enemyRigs);
  }
  updateSharedCamera(dt, elapsed);

  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) hudBanner.classList.add("hidden");
  }

  if (qualityMode === "high") composer.render();
  else renderer.render(scene, camera);
  renderColPreviewFrame(dt);

  fpsFrames++;
  const fpsElapsedSec = (now - fpsLastStamp) / 1000;
  if (fpsElapsedSec >= 0.5) {
    const curFps = Math.round(fpsFrames / fpsElapsedSec);
    lastMeasuredFps = curFps;
    hudFps.textContent = `${curFps} FPS`;

    // Dynamic FPS Auto-Scaler: automatically switch to Mode Rendah if FPS < 26 for 3s!
    if (qualityMode === "high" && !userLockedQuality && elapsed > 4.0) {
      if (curFps < 26) {
        lowFpsStreak += fpsElapsedSec;
        if (lowFpsStreak >= 3.0) {
          lowFpsStreak = 0;
          autoLowTriggered = true;
          applyQuality("low");
          if (room) showBanner("Mode Hemat aktif otomatis agar lancar 30 FPS", 2.8);
        }
      } else {
        lowFpsStreak = Math.max(0, lowFpsStreak - fpsElapsedSec);
      }
    }

    publishPerfStats(curFps);
    fpsFrames = 0;
    fpsLastStamp = now;
  }
}

async function boot() {
  authStatus.textContent = "Memuat dunia 3D...";
  btnAuthSubmit.disabled = true;
  if (btnGuestPlay) btnGuestPlay.disabled = true;

  try {
    const autoRoom = params.get("autojoin");
    const showStagePreview = params.get("charselect") === "1";
    const hallPromise = buildTempleHall(scene, renderer, qualityMode);
    const puzzlePromise = buildPuzzleZone(scene);
    await Promise.all([preloadCharacterModels(), preloadEnemyModels()]);

    const [h, pz] = await Promise.all([hallPromise, puzzlePromise]);
    hallApi = h;
    puzzleApi = pz;
    applyQuality(qualityMode);
    publishPerfStats();

    if (autoRoom) {
      const autoName = params.get("name") || ROLE_LABELS[selectedRole] || "Petualang";
      await joinTemple(autoName, selectedRole, autoRoom, false);
      renderHudState();
      return;
    }

    if (showStagePreview) {
      await enter3DCharacterSelect({
        name: "Ayah Budi",
        email: "keluarga@mabar.id",
        preferredRole: "ayah",
        level: 2,
        highestChapter: 3,
        lastRoomCode: "KUIL01",
      });
      window.__CHARSELECT_READY__ = true;
      return;
    }

    // Resume saved Family Code session automatically if token valid!
    if (familyToken) {
      const res = await fetch("/api/family/me", {
        headers: { Authorization: "Bearer " + familyToken },
      });
      const data = await res.json();
      if (res.ok && data.ok && data.family) {
        await enter3DCharacterSelect(data.family);
        return;
      }
    }

    // Legacy fallback: resume saved email login if token valid
    if (authToken) {
      const res = await fetch("/api/auth/me", {
        headers: { Authorization: "Bearer " + authToken },
      });
      const data = await res.json();
      if (res.ok && data.ok && data.user) {
        await enter3DCharacterSelect(data.user);
        return;
      }
    }

    if (!inCharSelectStage && !room) {
      buildLandingAttractShow();
      refreshLandingOnlineBadge();
      puzzleApi?.syncPuzzleState({
        blockX: -5.4,
        blockZ: 18.5,
        drumX: 5.4,
        drumZ: 18.5,
        eastGateOpen: true,
        mirror1Step: 2,
        mirror2Step: 7,
        mirrorSolved: true,
        courtyardGateOpen: true,
        northGateOpen: true,
        bossDoorOpen: true,
      });
    }
    authStatus.textContent = "";
    btnAuthSubmit.disabled = false;
    if (btnGuestPlay) btnGuestPlay.disabled = false;
    window.__LANDING_READY__ = true;
  } catch (err) {
    console.error("Boot error:", err);
    authStatus.textContent = "Gagal memuat aset: " + (err?.message || err);
    btnAuthSubmit.disabled = false;
    if (btnGuestPlay) btnGuestPlay.disabled = false;
  }
}

// === LANGKAH 5 (KOLEKSI): Buku Koleksi, Inventaris, Pohon Jurus & Pratinjau 3D ===
let activeColTab = "inventory";
let colPreviewRenderer = null;
let colPreviewScene = null;
let colPreviewCamera = null;
let colPreviewRig = null;
let colPreviewAuraRing = null;
let colPreviewKey = "";
let colPreviewYaw = 0.25;
let colPreviewDragging = false;
let colPreviewLastX = 0;

function ensureColPreview3D() {
  if (colPreviewRenderer || !colPreviewCanvas) return;
  try {
    colPreviewRenderer = new THREE.WebGLRenderer({
      canvas: colPreviewCanvas,
      alpha: true,
      antialias: true,
    });
    const initW = colPreviewCanvas.clientWidth || 160;
    const initH = colPreviewCanvas.clientHeight || 210;
    colPreviewRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    colPreviewRenderer.setSize(initW, initH, false);

    colPreviewScene = new THREE.Scene();
    colPreviewCamera = new THREE.PerspectiveCamera(36, initW / Math.max(1, initH), 0.1, 40);
    colPreviewCamera.position.set(0, 1.38, 4.1);
    colPreviewCamera.lookAt(0, 0.9, 0);

    colPreviewScene.add(new THREE.HemisphereLight(0xfff1d6, 0x3b334f, 1.4));
    const keyLight = new THREE.DirectionalLight(0xffdf9e, 2.2);
    keyLight.position.set(2.5, 4.5, 3.2);
    colPreviewScene.add(keyLight);
    const rim = new THREE.DirectionalLight(0x93c5fd, 0.9);
    rim.position.set(-2.5, 2.4, -2.5);
    colPreviewScene.add(rim);

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.98, 0.2, 24),
      new THREE.MeshStandardMaterial({ color: 0x4b4356, roughness: 0.6, metalness: 0.2 })
    );
    ped.position.y = -0.1;
    colPreviewScene.add(ped);

    colPreviewAuraRing = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 2.1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: getAdditiveGlowTexture(),
        color: 0xfde68a,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    colPreviewAuraRing.position.y = 0.02;
    colPreviewScene.add(colPreviewAuraRing);

    colPreviewCanvas.addEventListener("pointerdown", (e) => {
      colPreviewDragging = true;
      colPreviewLastX = e.clientX;
      colPreviewCanvas.setPointerCapture?.(e.pointerId);
    });
    colPreviewCanvas.addEventListener("pointermove", (e) => {
      if (!colPreviewDragging) return;
      colPreviewYaw += (e.clientX - colPreviewLastX) * 0.015;
      colPreviewLastX = e.clientX;
    });
    const endDrag = () => { colPreviewDragging = false; };
    colPreviewCanvas.addEventListener("pointerup", endDrag);
    colPreviewCanvas.addEventListener("pointercancel", endDrag);
  } catch (err) {
    console.warn("3D Preview fallback:", err?.message || err);
  }
}

function syncColPreviewRig(me) {
  if (!me || !colPreviewScene) return;
  const key = `${me.role}|${me.appearanceId}|${me.weaponId}|${me.armorId}`;
  const auraSpec = COSMETIC_CLOAKS.find((c) => c.id === me.cosmeticAuraId) || COSMETIC_CLOAKS[0];
  if (colPreviewAuraRing) {
    colPreviewAuraRing.material.color.setHex(auraSpec.colorHex || 0xfde68a);
  }
  if (colPreviewKey === key && colPreviewRig) return;
  colPreviewKey = key;
  if (colPreviewRig) {
    colPreviewScene.remove(colPreviewRig.root);
    colPreviewRig.dispose();
  }
  colPreviewRig = new CharacterRig(me.role, me.name, false, me.weaponId, me.armorId, me.appearanceId);
  colPreviewRig.root.position.set(0, 0, 0);
  colPreviewRig.serverPos.set(0, 0, 0);
  colPreviewRig.initialized = true;
  colPreviewRig.plate.sprite.visible = false;
  colPreviewScene.add(colPreviewRig.root);
}

function renderColPreviewFrame(dt) {
  if (!colPreviewRenderer || !collectionModal || collectionModal.classList.contains("hidden")) return;
  const w = colPreviewCanvas.clientWidth || 160;
  const h = colPreviewCanvas.clientHeight || 210;
  const targetAspect = w / Math.max(1, h);
  if (Math.abs(colPreviewCamera.aspect - targetAspect) > 0.01) {
    colPreviewRenderer.setSize(w, h, false);
    colPreviewCamera.aspect = targetAspect;
    colPreviewCamera.updateProjectionMatrix();
  }
  if (!colPreviewDragging) colPreviewYaw += dt * 0.65;
  if (colPreviewRig) {
    colPreviewRig.serverYaw = colPreviewYaw;
    colPreviewRig.model.rotation.y = colPreviewYaw;
    colPreviewRig.update(dt, performance.now() * 0.001, false);
  }
  if (colPreviewAuraRing) colPreviewAuraRing.rotation.z -= dt * 0.5;
  colPreviewRenderer.render(colPreviewScene, colPreviewCamera);
}

function parseJsonArray(str, fallback = []) {
  try {
    const arr = JSON.parse(str || "[]");
    return Array.isArray(arr) ? arr : fallback;
  } catch {
    return fallback;
  }
}

function toggleCollectionModal(forceState) {
  if (!collectionModal || !room) return;
  const open = typeof forceState === "boolean" ? forceState : collectionModal.classList.contains("hidden");
  collectionModal.classList.toggle("hidden", !open);
  if (open) {
    ensureColPreview3D();
    renderCollectionModal();
  }
}

btnCollection?.addEventListener("click", () => toggleCollectionModal());
btnSaveShrine?.addEventListener("click", () => room?.send("save_shrine"));

function toggleCampfireModal(forceState) {
  if (!campfireModal || !room) return;
  const open = typeof forceState === "boolean" ? forceState : campfireModal.classList.contains("hidden");
  campfireModal.classList.toggle("hidden", !open);
}
btnCampfire?.addEventListener("click", () => toggleCampfireModal());
btnCfClose?.addEventListener("click", () => toggleCampfireModal(false));
document.querySelectorAll(".cf-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    room?.send("campfire_gratitude", { message: btn.dataset.thanks || btn.textContent });
  });
});

const btnHudMenu = document.getElementById("btn-hud-menu");
const hudMoreDrawer = document.getElementById("hud-more-drawer");
if (window.innerWidth <= 960 && mapGuideCard) {
  mapGuideCard.classList.add("hidden");
}
btnHudMenu?.addEventListener("click", (e) => {
  e.stopPropagation();
  hudMoreDrawer?.classList.toggle("open");
});
window.addEventListener("pointerdown", (e) => {
  if (hudMoreDrawer?.classList.contains("open") && !hudMoreDrawer.contains(e.target) && e.target !== btnHudMenu) {
    hudMoreDrawer.classList.remove("open");
  }
});

// Override '?' Hint button to cycle 3-Tier Server Hints (Tingkat 1 -> 2 -> 3)
btnHint?.addEventListener("click", () => {
  if (room) room.send("request_hint");
});

window.__OPEN_CAMPFIRE__ = () => toggleCampfireModal(true);
btnColClose?.addEventListener("click", () => toggleCollectionModal(false));
colTabBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    activeColTab = btn.dataset.coltab || "inventory";
    colTabBtns.forEach((b) => b.classList.toggle("active", b === btn));
    renderCollectionModal();
  });
});

const SVG_ICONS = {
  shield: '<svg class="ui-ico-sm" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  fortress: '<svg class="ui-ico-sm" viewBox="0 0 24 24"><path d="M3 21h18"/><path d="M5 21V7l3-2 3 2v14"/><path d="M13 21V7l3-2 3 2v14"/><path d="M9 14h6"/></svg>',
  sword: '<svg class="ui-ico-sm" viewBox="0 0 24 24"><path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/></svg>',
  bolt: '<svg class="ui-ico-sm" viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
  flame: '<svg class="ui-ico-sm" viewBox="0 0 24 24"><path d="M12 2c1 4-2 6-2 10a4 4 0 0 0 8 0c0-4-3-7-6-10z"/></svg>',
  sun: '<svg class="ui-ico-sm" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
  heart: '<svg class="ui-ico-sm" viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
  clock: '<svg class="ui-ico-sm" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>',
  spark: '<svg class="ui-ico-sm" viewBox="0 0 24 24"><polygon points="12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9 12 2"/></svg>',
  book: '<svg class="ui-ico-sm" viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  wind: '<svg class="ui-ico-sm" viewBox="0 0 24 24"><path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2"/></svg>',
  moon: '<svg class="ui-ico-sm" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  gem: '<svg class="ui-ico-sm" viewBox="0 0 24 24"><polygon points="6 3 18 3 22 9 12 22 2 9 6 3"/></svg>',
  target: '<svg class="ui-ico-sm" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
  lock: '<svg class="ui-ico-xs" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  check: '<svg class="ui-ico-xs" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>',
  anvil: '<svg class="ui-ico-xs" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
};

function renderCollectionModal() {
  if (!room || !colTabContent) return;
  const me = room.state.players.get(room.sessionId);
  if (!me) return;

  const lvInfo = getLevelInfoFromXp(room.state.familyXp || 0);
  const shards = room.state.lightShards ?? 0;
  const unlockedSkills = parseJsonArray(me.unlockedSkillsJson, []);
  const achievements = parseJsonArray(room.state.achievementsJson, ["ach_first_step"]);
  const unlockedCosmetics = parseJsonArray(room.state.unlockedCosmeticsJson, ["aura_default"]);
  const skillBonuses = computeSkillBonuses(me.role, unlockedSkills);

  if (colLvBadge) colLvBadge.textContent = `Lv. ${lvInfo.level}`;
  if (colXpFill) colXpFill.style.width = `${lvInfo.progressPct}%`;
  if (colXpText) {
    colXpText.textContent =
      lvInfo.level >= lvInfo.maxLevel
        ? `${lvInfo.xp} XP (Maks)`
        : `${lvInfo.intoLevel}/${lvInfo.neededForNext} XP`;
  }
  const xpTip = document.getElementById("col-xp-tip");
  if (xpTip) xpTip.title = `Total ${lvInfo.xp} XP · XP dibagi rata ke seluruh anggota keluarga`;
  if (colShardsBadge) colShardsBadge.textContent = `${shards} Serpihan`;
  if (colSpBadge) colSpBadge.textContent = `${me.skillPoints || 0} Poin`;

  syncColPreviewRig(me);

  const hero = getHeroSpec(me.role);
  const wep = getWeaponSpec(me.role, me.weaponId);
  const arm = getArmorSpec(me.armorId);
  const upDmg = Math.round(
    (wep.damage[0] || 16) * (arm.dmgMult || 1) * getWeaponUpgradeMult(me.weaponUpgrade || 0) * skillBonuses.dmgMult
  );
  const totalDefPct = Math.round(((wep.defBonus || 0) + (arm.defBonus || 0) + (skillBonuses.defBonus || 0)) * 100);
  if (colStatSummary) {
    colStatSummary.innerHTML = `
      <div class="col-char-head">
        <span class="col-char-name">${me.name}</span>
        <span class="col-char-role">${hero.badge}</span>
      </div>
      <div class="col-core-stats">
        <div class="col-stat-box"><div class="col-stat-lbl">HP</div><div class="col-stat-val">${me.maxHp}</div></div>
        <div class="col-stat-box"><div class="col-stat-lbl">ATK</div><div class="col-stat-val">${upDmg}</div></div>
        <div class="col-stat-box"><div class="col-stat-lbl">DEF</div><div class="col-stat-val">${totalDefPct}%</div></div>
      </div>
      <div class="col-stat-note">Kostum tidak memengaruhi stat</div>
    `;
  }

  colTabContent.innerHTML = "";

  // Authentic RPG Paper-Doll + 64x64 Icon Slot Grid for Perlengkapan & Kostum tabs!
  const handledByPaperDoll = renderPaperDollAndBag({
    tab: activeColTab,
    me,
    room,
    hero,
    ARMOR_SETS,
    RARITY_META,
    COSMETIC_CLOAKS,
    ACHIEVEMENTS,
    MAX_UPGRADE_LEVEL,
    SVG_ICONS,
    shards,
    unlockedCosmetics,
    achievements,
    getAppearancesForRole,
    getUpgradeCost,
    colTabContent,
    paperDollLeftEl: pdSlotsLeft,
    paperDollRightEl: pdSlotsRight,
  });

  if (handledByPaperDoll) {
    return;
  } else if (activeColTab === "skills") {
    const tree = getSkillTreeForRole(me.role);
    const branches = [];
    tree.forEach((sk) => {
      const bName = sk.branch || "Jalur";
      let grp = branches.find((b) => b.name === bName);
      if (!grp) {
        grp = { name: bName, nodes: [] };
        branches.push(grp);
      }
      grp.nodes.push(sk);
    });

    const wrap = document.createElement("div");
    wrap.className = "skill-tree-wrap";

    branches.forEach((br) => {
      const sorted = [...br.nodes].sort((a, b) => a.tier - b.tier);
      const box = document.createElement("div");
      box.className = "skill-branch";
      box.innerHTML = `<div class="skill-branch-head"><span>Jalur ${br.name}</span><span>T1 → T2 → T3</span></div>`;

      const track = document.createElement("div");
      track.className = "skill-track";

      sorted.forEach((sk, idx) => {
        const isUnlocked = unlockedSkills.includes(sk.id);
        const reqMet = !sk.req || unlockedSkills.includes(sk.req);
        const canBuy = !isUnlocked && reqMet && (me.skillPoints || 0) > 0;
        const stateCls = isUnlocked ? "state-active" : reqMet ? "state-available" : "state-locked";
        const reqName = sk.req ? tree.find((x) => x.id === sk.req)?.name : "";

        const node = document.createElement("div");
        node.className = `skill-node ${stateCls}`;
        node.innerHTML = `
          <div class="skill-node-top">
            <div class="skill-node-title">${SVG_ICONS[sk.icon] || SVG_ICONS.bolt}<span>${sk.name}</span></div>
            <span class="skill-tier-tag">T${sk.tier}</span>
          </div>
          <div class="skill-node-desc">${sk.desc}</div>
          ${reqName ? `<div class="skill-node-req">Butuh: ${reqName}</div>` : `<div class="skill-node-req">Jurus Awal</div>`}
          <div class="col-card-actions">
            <button type="button" class="col-act-btn ${
              isUnlocked ? "active-state" : canBuy ? "primary" : ""
            }" data-unlock-sk="${sk.id}" ${canBuy ? "" : "disabled"}>${
          isUnlocked
            ? `${SVG_ICONS.check} Aktif`
            : !reqMet
            ? `${SVG_ICONS.lock} Terkunci`
            : "Buka (1 Poin)"
        }</button>
          </div>
        `;
        track.appendChild(node);

        if (idx < sorted.length - 1) {
          const conn = document.createElement("div");
          conn.className = "skill-conn" + (isUnlocked ? " lit" : "");
          track.appendChild(conn);
        }
      });

      box.appendChild(track);
      wrap.appendChild(box);
    });

    colTabContent.appendChild(wrap);
    colTabContent.querySelectorAll("[data-unlock-sk]").forEach((b) =>
      b.addEventListener("click", () => room.send("unlock_skill", { skillId: b.dataset.unlockSk }))
    );
  } else if (activeColTab === "cosmetics") {
    const t1 = document.createElement("div");
    t1.className = "col-section-title";
    t1.textContent = "Tampilan Karakter (Kostum tidak memengaruhi stat)";
    colTabContent.appendChild(t1);

    const g1 = document.createElement("div");
    g1.className = "col-grid";
    getAppearancesForRole(me.role).forEach((app) => {
      const isEq = me.appearanceId === app.id;
      const card = document.createElement("div");
      card.className = "col-card" + (isEq ? " equipped" : "");
      card.innerHTML = `
        <div class="col-card-head">
          <div class="col-card-name"><span class="cs-app-swatch" style="background:${app.swatch}"></span><span>${app.name}</span></div>
          <span class="col-rarity">Kostum</span>
        </div>
        <div class="col-card-desc">Mengubah skin, helm, dan jubah karakter.</div>
        <div class="col-card-actions">
          <button type="button" class="col-act-btn ${isEq ? "active-state" : "primary"}" data-equip-app="${app.id}">${isEq ? `${SVG_ICONS.check} Dipakai` : "Pakai"}</button>
        </div>
      `;
      g1.appendChild(card);
    });
    colTabContent.appendChild(g1);

    const t2 = document.createElement("div");
    t2.className = "col-section-title";
    t2.textContent = "Aura & Lencana Pencapaian";
    colTabContent.appendChild(t2);

    const g2 = document.createElement("div");
    g2.className = "col-grid";
    COSMETIC_CLOAKS.forEach((c) => {
      const isOwned = unlockedCosmetics.includes(c.id);
      const isEq = me.cosmeticAuraId === c.id;
      const rMeta = RARITY_META[c.rarity] || RARITY_META.biasa;
      const card = document.createElement("div");
      card.className = "col-card" + (isEq ? " equipped" : !isOwned ? " locked" : "");
      card.innerHTML = `
        <div class="col-card-head">
          <div class="col-card-name">${SVG_ICONS.spark}<span>${c.name}</span></div>
          <span class="col-rarity ${c.rarity || "biasa"}">${rMeta.label}</span>
        </div>
        <div class="col-card-desc">${c.source}</div>
        <div class="col-card-actions">
          <button type="button" class="col-act-btn ${isEq ? "active-state" : isOwned ? "primary" : ""}" data-equip-aura="${c.id}" ${
        !isOwned ? "disabled" : ""
      }>${isEq ? `${SVG_ICONS.check} Dipakai` : isOwned ? "Pakai" : `${SVG_ICONS.lock} Terkunci`}</button>
        </div>
      `;
      g2.appendChild(card);
    });
    colTabContent.appendChild(g2);

    colTabContent.querySelectorAll("[data-equip-app]").forEach((b) =>
      b.addEventListener("click", () => room.send("change_appearance", { appearanceId: b.dataset.equipApp }))
    );
    colTabContent.querySelectorAll("[data-equip-aura]").forEach((b) =>
      b.addEventListener("click", () => room.send("equip_cosmetic", { cosmeticAuraId: b.dataset.equipAura }))
    );
  } else {
    const t = document.createElement("div");
    t.className = "col-section-title";
    t.textContent = `Kodeks Pencapaian (${achievements.length}/${ACHIEVEMENTS.length} Terbuka)`;
    colTabContent.appendChild(t);

    const grid = document.createElement("div");
    grid.className = "col-grid";
    ACHIEVEMENTS.forEach((a) => {
      const done = achievements.includes(a.id);
      const card = document.createElement("div");
      card.className = "col-card" + (done ? " unlocked" : " locked");
      card.innerHTML = `
        <div class="col-card-head">
          <div class="col-card-name">${SVG_ICONS.book}<span>${a.name}</span></div>
          <span class="col-rarity ${done ? "done" : ""}">${done ? "Tercapai" : "Belum"}</span>
        </div>
        <div class="col-card-desc">${a.desc}</div>
        <div class="col-card-src">Hadiah: ${a.rewardText}</div>
      `;
      grid.appendChild(card);
    });
    colTabContent.appendChild(grid);
  }
}

window.__OPEN_COLLECTION__ = (tab = "inventory") => {
  activeColTab = tab;
  colTabBtns.forEach((b) => b.classList.toggle("active", b.dataset.coltab === tab));
  toggleCollectionModal(true);
};

requestAnimationFrame(animate);
boot();
