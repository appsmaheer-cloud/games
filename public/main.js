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

const viewport = document.getElementById("viewport");
const lobbyOverlay = document.getElementById("lobby-overlay");
const lobbyStatus = document.getElementById("lobby-status");
const inputName = document.getElementById("input-name");
const inputRoom = document.getElementById("input-room");
const selectQuality = document.getElementById("select-quality");
const btnJoin = document.getElementById("btn-join");
const roleCards = Array.from(document.querySelectorAll(".role-card"));

const hud = document.getElementById("hud");
const hudZoneName = document.getElementById("hud-zone-name");
const hudMission = document.getElementById("hud-mission");
const hudRoom = document.getElementById("hud-room");
const hudWorldDot = document.getElementById("hud-world-dot");
const hudParty = document.getElementById("hud-party");
const hudBanner = document.getElementById("hud-banner");
const hudFps = document.getElementById("hud-fps");
const contextPrompt = document.getElementById("context-prompt");
const btnShadow = document.getElementById("btn-shadow");
const btnTouchToggle = document.getElementById("btn-touch-toggle");
const btnHint = document.getElementById("btn-hint");
const btnResetPuzzle = document.getElementById("btn-reset-puzzle");
const btnQuality = document.getElementById("btn-quality");

const btnChatToggle = document.getElementById("btn-chat-toggle");
const chatDrawer = document.getElementById("chat-drawer");
const chatLog = document.getElementById("chat-log");
const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");
const quickChatBtns = Array.from(document.querySelectorAll(".qchat-btn"));

const keypadModal = document.getElementById("keypad-modal");
const keypadDisplay = document.getElementById("keypad-display");
const keypadGrid = document.getElementById("keypad-grid");
const btnKeypadClose = document.getElementById("btn-keypad-close");

const touchControls = document.getElementById("touch-controls");
const joyZone = document.getElementById("joy-zone");
const joyKnob = document.getElementById("joy-knob");
const btnTouchJump = document.getElementById("btn-touch-jump");
const btnTouchAttack = document.getElementById("btn-touch-attack");
const btnTouchCoop = document.getElementById("btn-touch-coop");
const btnTouchAction = document.getElementById("btn-touch-action");
const btnTouchShadow = document.getElementById("btn-touch-shadow");

const params = new URLSearchParams(window.location.search);
let selectedRole = params.get("role") || "ayah";
let qualityMode = params.get("quality") === "low" ? "low" : "high";
selectQuality.value = qualityMode;

const ROLE_COLORS = { ayah: "#f59e0b", anak: "#38bdf8", pemanah: "#34d399" };
const ROLE_LABELS = { ayah: "Ayah", anak: "Anak", pemanah: "Pemanah" };

function syncRoleSelection(role) {
  selectedRole = role;
  roleCards.forEach((c) => c.classList.toggle("selected", c.dataset.role === role));
  if (!inputName.dataset.edited) inputName.value = ROLE_LABELS[role] || "Petualang";
}
roleCards.forEach((card) => card.addEventListener("click", () => syncRoleSelection(card.dataset.role)));
inputName.addEventListener("input", () => (inputName.dataset.edited = "1"));
syncRoleSelection(selectedRole);

// --- RENDERER & SCENE (Optimized for smooth 60 FPS!) ---
const renderer = new THREE.WebGLRenderer({
  antialias: qualityMode === "high",
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, qualityMode === "high" ? 1.5 : 1.0));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
viewport.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.25, 150);
camera.position.set(0, 10.5, 34.5);
camera.lookAt(0, 1.5, 19.0);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(Math.round(window.innerWidth * 0.5), Math.round(window.innerHeight * 0.5)),
  0.28,
  0.5,
  0.88
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

const vfx = new CombatVfxManager(scene);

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

// Touch mode: auto-on for phones/tablets OR ?touch=1 OR toggled via "📱 Kontrol HP"
let touchVisible =
  params.get("touch") === "1" ||
  "ontouchstart" in window ||
  navigator.maxTouchPoints > 0 ||
  window.innerWidth < 860;

function setTouchControlsVisible(vis) {
  touchVisible = Boolean(vis);
  if (room) {
    touchControls.classList.toggle("hidden", !touchVisible);
  }
  document.body.classList.toggle("touch-active", touchVisible);
  btnTouchToggle.classList.toggle("active", touchVisible);
}
btnTouchToggle.addEventListener("click", () => setTouchControlsVisible(!touchVisible));

function showBanner(text, duration = 2.8) {
  hudBanner.textContent = text;
  hudBanner.classList.remove("hidden");
  bannerTimer = duration;
}

btnChatToggle.addEventListener("click", () => {
  chatDrawer.classList.toggle("hidden");
});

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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isHigh ? 1.5 : 1.0));
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  hallApi?.setQuality(mode);
  btnQuality.textContent = isHigh ? "Tinggi" : "Rendah";
  selectQuality.value = mode;
}

btnQuality.addEventListener("click", () => applyQuality(qualityMode === "high" ? "low" : "high"));
selectQuality.addEventListener("change", () => applyQuality(selectQuality.value));
btnHint.addEventListener("click", () => room?.send("request_hint"));
btnResetPuzzle.addEventListener("click", () => room?.send("reset_puzzle"));
btnShadow.addEventListener("click", () => room?.send("toggle_shadow"));

chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const txt = chatInput.value.trim();
  if (txt && room) {
    room.send("chat", { text: txt });
    chatInput.value = "";
  }
  chatInput.blur();
});
quickChatBtns.forEach((b) => {
  b.addEventListener("click", () => room?.send("chat", { text: b.dataset.msg }));
});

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

// --- ZERO-DELAY INPUT & INSTANT ATTACK ---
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
  const step = myRig.triggerLocalAttackImmediate();
  if (step > 0) {
    vfx.spawnSlashArc(
      myRig.root.position.x,
      myRig.root.position.y,
      myRig.root.position.z,
      myRig.model.rotation.y,
      myRig.role,
      step
    );
  }
  // Immediate WebSocket packet (0ms queue delay!)
  room.send("attack_now", { yaw: myRig.model.rotation.y });
}

window.addEventListener("keydown", (e) => {
  if (document.activeElement && document.activeElement.tagName === "INPUT") return;
  const isRepeat = keys.has(e.code);
  keys.add(e.code);
  if (e.code === "Space" && !isRepeat) {
    e.preventDefault();
    jumpQueued = true;
  } else if ((e.code === "KeyJ" || e.code === "Enter") && !isRepeat) {
    fireAttackImmediate();
  } else if ((e.code === "KeyE" || e.code === "KeyK") && !isRepeat) {
    coopQueued = true;
  } else if (e.code === "KeyG" && !isRepeat) {
    interactQueued = true;
  } else if ((e.code === "KeyQ" || e.code === "Tab") && !isRepeat) {
    e.preventDefault();
    room?.send("toggle_shadow");
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

renderer.domElement.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse" && e.button === 0 && room && keypadModal.classList.contains("hidden")) {
    fireAttackImmediate();
  }
});

// Virtual Joystick
let joyPointerId = null;
let joyCenter = { x: 0, y: 0 };
const JOY_MAX = 44;

joyZone.addEventListener("pointerdown", (e) => {
  joyPointerId = e.pointerId;
  joyZone.setPointerCapture(e.pointerId);
  const rect = joyZone.getBoundingClientRect();
  joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  updateJoystick(e.clientX, e.clientY);
});
joyZone.addEventListener("pointermove", (e) => {
  if (e.pointerId !== joyPointerId) return;
  updateJoystick(e.clientX, e.clientY);
});
function resetJoystick() {
  joyPointerId = null;
  touchState.mx = 0;
  touchState.mz = 0;
  touchState.run = false;
  joyKnob.style.transform = "translate(0px, 0px)";
}
joyZone.addEventListener("pointerup", resetJoystick);
joyZone.addEventListener("pointercancel", resetJoystick);

function updateJoystick(cx, cy) {
  let dx = cx - joyCenter.x;
  let dy = cy - joyCenter.y;
  const dist = Math.hypot(dx, dy);
  if (dist > JOY_MAX) {
    dx = (dx / dist) * JOY_MAX;
    dy = (dy / dist) * JOY_MAX;
  }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  touchState.mx = dx / JOY_MAX;
  touchState.mz = dy / JOY_MAX;
  touchState.run = dist / JOY_MAX > 0.68;
}

btnTouchAttack.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  fireAttackImmediate();
});
btnTouchJump.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  touchState.jumpQueued = true;
});
btnTouchCoop.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  touchState.coopQueued = true;
});
btnTouchShadow.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  room?.send("toggle_shadow");
});
btnTouchAction.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  touchState.actionHeld = true;
  touchState.interactQueued = true;
  btnTouchAction.classList.add("active");
});
btnTouchAction.addEventListener("pointerup", () => {
  touchState.actionHeld = false;
  btnTouchAction.classList.remove("active");
});
btnTouchAction.addEventListener("pointercancel", () => {
  touchState.actionHeld = false;
  btnTouchAction.classList.remove("active");
});

function readRawMovement() {
  let mx = 0;
  let mz = 0;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;
  if (keys.has("KeyW") || keys.has("ArrowUp")) mz -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) mz += 1;

  if (Math.hypot(touchState.mx, touchState.mz) > 0.08) {
    mx = touchState.mx;
    mz = touchState.mz;
  }
  const run = keys.has("ShiftLeft") || keys.has("ShiftRight") || touchState.run;
  const grab = keys.has("KeyG") || touchState.actionHeld;
  const revive = keys.has("KeyF") || touchState.actionHeld;
  return { mx, mz, run, grab, revive };
}

function consumeInputPacket() {
  const mv = readRawMovement();
  const jump = jumpQueued || touchState.jumpQueued;
  const coop = coopQueued || touchState.coopQueued;
  const interact = interactQueued || touchState.interactQueued;

  jumpQueued = false;
  coopQueued = false;
  interactQueued = false;
  touchState.jumpQueued = false;
  touchState.coopQueued = false;
  touchState.interactQueued = false;

  return { ...mv, jump, coop, interact };
}

// --- CONTEXTUAL PROMPT & SMART MOBILE BUTTON LABEL ---
function updateContextAndZoneHud() {
  if (!room) return;
  const myRig = rigs.get(room.sessionId);
  const pz = room.state.puzzle;
  if (!myRig || !pz) return;

  const x = myRig.root.position.x;
  const y = myRig.root.position.y;
  const z = myRig.root.position.z;

  // Active Zone name
  if (z > 10.2) hudZoneName.textContent = "Zona 1: Halaman Kuil";
  else if (z > -14.0) hudZoneName.textContent = "Zona 2: Aula Pilar";
  else if (z > -24.8) hudZoneName.textContent = "Zona 3: Jurang Bayang";
  else hudZoneName.textContent = "Zona 4: Pelataran Segel";

  // Concise single mission objective
  if (!pz.courtyardGateOpen) {
    hudMission.textContent = `Misi 1/4: Dorong/Tarik Balok (${pz.blockSolved ? "✓" : "…"}) & Drum (${pz.drumSolved ? "✓" : "…"}) ke Pelat`;
  } else if (!pz.mirrorSolved) {
    hudMission.textContent = "Misi 2/4: Tahan Tuas agar Sinar Cermin 1 tembus ke Cermin 2 -> Kristal";
  } else if (!pz.bridgeSolved) {
    hudMission.textContent = "Misi 3/4: Anak (Dunia Bayang) pandu Ayah seberangi Jurang ke 2 Pelat";
  } else if (!pz.keypadSolved) {
    hudMission.textContent = "Misi 4/4: Buka Kunci 3 Angka Dua Dunia di Gerbang Segel Utara";
  } else {
    hudMission.textContent = "✦ Semua Misi Zona 1–4 Selesai! Gerbang Segel Bos Siap! ✦";
  }

  // Contextual single proximity hint + smart mobile button label
  let prompt = "";
  let mobileLabel = "TARIK / G";

  // Check downed teammate nearby
  let downedNear = false;
  room.state.players.forEach((p, id) => {
    if (id !== room.sessionId && p.downed && Math.hypot(p.x - x, p.z - z) <= 3.0) {
      downedNear = true;
    }
  });

  if (downedNear) {
    prompt = "Tahan [F / TOLONG] untuk membangkitkan teman";
    mobileLabel = "TOLONG";
  } else if (!pz.blockSolved && Math.hypot(pz.blockX - x, pz.blockZ - z) <= 2.3) {
    prompt =
      myRig.role === "ayah"
        ? "Maju: Dorong Balok · Tahan [G] sambil mundur: Tarik Balok"
        : "Balok khusus Ayah · Kamu bisa dorong/tarik Drum di kanan";
    mobileLabel = "TARIK";
  } else if (!pz.drumSolved && Math.hypot(pz.drumX - x, pz.drumZ - z) <= 2.2) {
    prompt = "Maju: Dorong Drum · Tahan [G] sambil mundur: Tarik Drum";
    mobileLabel = "TARIK";
  } else if (Math.hypot(-3.6 - x, 1.6 - z) <= 2.4 && y < 2) {
    prompt = "Tekan [G] memutar Cermin 1 (arahkan sinar ke Ruang Timur)";
    mobileLabel = "PUTAR";
  } else if (Math.hypot(9.2 - x, 1.6 - z) <= 2.4 && y < 2) {
    prompt = "Tekan [G] memutar Cermin 2 ke Kristal Balkon";
    mobileLabel = "PUTAR";
  } else if (Math.hypot(4.6 - x, 4.4 - z) <= 2.1 && y < 2 && !pz.leverLatched) {
    prompt = "Berdiri di sini menahan Tuas agar jeruji turun & cahaya tembus!";
  } else if (Math.hypot(0 - x, -36.2 - z) <= 4.2 && y > 2.5) {
    prompt = "Tekan [G] membuka Kunci Segel 3 Angka";
    mobileLabel = "KUNCI";
  }

  btnTouchAction.textContent = mobileLabel;
  if (prompt) {
    contextPrompt.textContent = prompt;
    contextPrompt.classList.remove("hidden");
  } else {
    contextPrompt.classList.add("hidden");
  }

  // Auto-open chat drawer gently when entering Zona 3 Shadow Bridge
  if (z < -13.2 && z > -25.5 && !chatDrawer.dataset.autoShown) {
    chatDrawer.dataset.autoShown = "1";
    chatDrawer.classList.remove("hidden");
  }
}

function renderHudState() {
  if (!room) return;
  hudRoom.textContent = room.state.roomCode || "KUIL01";

  const me = room.state.players.get(room.sessionId);
  const inShadow = Boolean(me?.inShadow);
  const isAnak = me?.role === "anak";

  btnShadow.classList.toggle("hidden", !isAnak);
  btnTouchShadow.classList.toggle("hidden", !isAnak);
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
  }

  const energy = room.state.teamEnergy ?? 0;
  btnTouchCoop.classList.toggle("ready", energy >= 100);

  hudParty.innerHTML = "";
  room.state.players.forEach((p, id) => {
    const chip = document.createElement("div");
    chip.className =
      "party-chip" + (id === room.sessionId ? " me" : "") + (p.downed ? " downed" : "");
    const dot = document.createElement("span");
    dot.className = "party-dot";
    dot.style.background = ROLE_COLORS[p.role] || "#f0be67";
    const label = document.createElement("span");
    label.textContent = p.name;
    const hpSpan = document.createElement("span");
    hpSpan.className = "party-hp";
    hpSpan.textContent = p.downed ? "TOLONG!" : `${p.hp}`;
    chip.append(dot, label, hpSpan);
    hudParty.appendChild(chip);
  });
}

// --- COLYSEUS CONNECTION ---
async function joinTemple(name, role, roomCode) {
  btnJoin.disabled = true;
  lobbyStatus.textContent = "Menghubungkan ke server kuil...";

  try {
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    const client = new window.Colyseus.Client(`${proto}://${window.location.host}`);
    room = await client.joinOrCreate("temple", {
      name: name.trim() || ROLE_LABELS[role] || "Petualang",
      role,
      roomCode: roomCode.trim().toUpperCase() || "KUIL01",
    });

    lobbyOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
    setTouchControlsVisible(touchVisible);

    room.state.players.onAdd((player, sessionId) => {
      if (!rigs.has(sessionId)) {
        const rig = new CharacterRig(player.role, player.name, sessionId === room.sessionId);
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
      if (data?.keypadSolved) {
        showBanner("Segel 3 Angka sudah terbuka!", 2.4);
        return;
      }
      keypadBuffer = "";
      updateKeypadDisplay();
      keypadModal.classList.remove("hidden");
    });

    room.onMessage("chat_msg", (msg) => {
      if (!msg) return;
      appendChatLine(msg.name, msg.role, msg.text);
      rigs.get(msg.senderId)?.showChatBubble(msg.text);
    });

    room.onMessage("combat_event", (ev) => {
      if (!ev) return;
      if (ev.type === "hit") {
        vfx.spawnHitSpark(ev.x, ev.y, ev.z, ev.comboStep || 1);
        enemyRigs.get(ev.targetId)?.flashHit();
        if (ev.comboStep >= 3) {
          camShakeTimer = 0.12;
          camShakeAmp = 0.16;
        }
      } else if (ev.type === "smoke") {
        vfx.spawnSmokeCloud(ev.x, ev.y, ev.z);
      } else if (ev.type === "coop_blast") {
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
        vfx.spawnReviveBurst(ev.x, ev.y, ev.z);
        showBanner(`${ev.name} bangkit kembali!`, 2.0);
      } else if (ev.type === "puzzle_solved") {
        showBanner(`✦ ${ev.text} ✦`, 3.0);
      } else if (ev.type === "all_puzzles_solved") {
        showBanner(`✦ SELAMAT! Gerbang Segel (${ev.code}) terbuka oleh ${ev.solver}! ✦`, 4.5);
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

btnJoin.addEventListener("click", () => joinTemple(inputName.value, selectedRole, inputRoom.value));

// --- MULTI-ZONE SHARED CINEMATIC CAMERA ---
const camTarget = new THREE.Vector3(0, 1.5, 20);
const camDesiredPos = new THREE.Vector3(0, 9.5, 32);

function updateSharedCamera(dt, elapsed) {
  if (rigs.size === 0) {
    const angle = Math.sin(elapsed * 0.18) * 0.3;
    camera.position.set(Math.sin(angle) * 12, 9.5, 24 + Math.cos(angle) * 8);
    camera.lookAt(0, 1.8, 12);
    return;
  }

  let sumX = 0, sumY = 0, sumZ = 0;
  let minX = Infinity, maxX = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  rigs.forEach((rig) => {
    const p = rig.root.position;
    sumX += p.x;
    sumY += p.y;
    sumZ += p.z;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  });

  const count = rigs.size;
  const cx = sumX / count;
  const cy = sumY / count;
  const cz = sumZ / count;
  const spread = Math.hypot(maxX - minX, Math.min(14, maxZ - minZ));
  const zoomOut = THREE.MathUtils.clamp(spread * 0.42, 0, 7.5);

  hallApi?.trackFocusZ(cz);

  const desiredLook = new THREE.Vector3(cx * 0.85, cy + 1.25, cz - 1.5);
  // High unobstructed crane angle whenever crossing dividing walls at z=+10 or z=-14!
  if (cz < -13.5) {
    camDesiredPos.set(cx * 0.72, cy + 11.2 + zoomOut * 0.4, cz + 8.8 + zoomOut * 0.5);
  } else if (cz > 6.5 && cz < 13.5) {
    camDesiredPos.set(cx * 0.72, cy + 11.0 + zoomOut * 0.4, cz + 9.5 + zoomOut * 0.5);
  } else {
    camDesiredPos.set(cx * 0.72, cy + 7.6 + zoomOut * 0.5, cz + 10.8 + zoomOut * 0.7);
  }

  const smooth = 1 - Math.exp(-6.5 * dt);
  camTarget.lerp(desiredLook, smooth);
  camera.position.lerp(camDesiredPos, smooth);

  if (camShakeTimer > 0) {
    camShakeTimer = Math.max(0, camShakeTimer - dt);
    camera.position.x += (Math.random() - 0.5) * camShakeAmp;
    camera.position.y += (Math.random() - 0.5) * camShakeAmp;
  }

  camera.lookAt(camTarget);
}

// --- MAIN LOOP (60 Hz Prediction & Responsive Input) ---
let lastTime = performance.now();
let inputAccum = 0;
let hudAccum = 0;
let fpsFrames = 0;
let fpsTimer = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  const elapsed = now / 1000;

  if (room) {
    const mv = readRawMovement();
    rigs.get(room.sessionId)?.predictLocalMovement(dt, mv.mx, mv.mz, mv.run, mv.grab);

    inputAccum += dt;
    if (inputAccum >= 1 / 45 || jumpQueued || coopQueued || interactQueued || touchState.jumpQueued || touchState.coopQueued || touchState.interactQueued) {
      inputAccum = 0;
      room.send("input", consumeInputPacket());
    }

    hudAccum += dt;
    if (hudAccum >= 0.15) {
      hudAccum = 0;
      updateContextAndZoneHud();
    }
  }

  hallApi?.update(dt, elapsed);
  puzzleApi?.update(dt, elapsed);
  rigs.forEach((rig) => rig.update(dt, elapsed));
  enemyRigs.forEach((erig) => erig.update(dt));
  vfx.update(dt);
  updateSharedCamera(dt, elapsed);

  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) hudBanner.classList.add("hidden");
  }

  if (qualityMode === "high") composer.render();
  else renderer.render(scene, camera);

  fpsFrames++;
  fpsTimer += dt;
  if (fpsTimer >= 0.5) {
    hudFps.textContent = `${Math.round(fpsFrames / fpsTimer)} FPS`;
    fpsFrames = 0;
    fpsTimer = 0;
  }
}

async function boot() {
  lobbyStatus.textContent = "Memuat 4 Zona Kuil & Karakter...";
  btnJoin.disabled = true;

  try {
    const autoRoom = params.get("autojoin");
    const hallPromise = buildTempleHall(scene, renderer, qualityMode);
    const puzzlePromise = buildPuzzleZone(scene);
    await Promise.all([preloadCharacterModels(), preloadEnemyModels()]);

    if (autoRoom) {
      const autoName = params.get("name") || ROLE_LABELS[selectedRole] || "Petualang";
      inputName.value = autoName;
      inputRoom.value = autoRoom;
      const [h, pz] = await Promise.all([
        hallPromise,
        puzzlePromise,
        joinTemple(autoName, selectedRole, autoRoom),
      ]);
      hallApi = h;
      puzzleApi = pz;
      applyQuality(qualityMode);
      renderHudState();
    } else {
      const [h, pz] = await Promise.all([hallPromise, puzzlePromise]);
      hallApi = h;
      puzzleApi = pz;
      applyQuality(qualityMode);
      lobbyStatus.textContent = "";
      btnJoin.disabled = false;
    }
  } catch (err) {
    console.error("Boot error:", err);
    lobbyStatus.textContent = "Gagal memuat aset: " + (err?.message || err);
  }
}

requestAnimationFrame(animate);
boot();
