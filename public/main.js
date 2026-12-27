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
const hudRoom = document.getElementById("hud-room");
const hudWorldDot = document.getElementById("hud-world-dot");
const hudWorldTag = document.getElementById("hud-world-tag");
const hudParty = document.getElementById("hud-party");
const hudPuzzles = document.getElementById("hud-puzzles");
const hudEnergyText = document.getElementById("hud-energy-text");
const hudEnergyFill = document.getElementById("hud-energy-fill");
const hudBanner = document.getElementById("hud-banner");
const hudFps = document.getElementById("hud-fps");
const btnShadow = document.getElementById("btn-shadow");
const btnHint = document.getElementById("btn-hint");
const btnResetPuzzle = document.getElementById("btn-reset-puzzle");
const btnResetWave = document.getElementById("btn-reset-wave");
const btnQuality = document.getElementById("btn-quality");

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
const btnTouchRevive = document.getElementById("btn-touch-revive");
const btnTouchInteract = document.getElementById("btn-touch-interact");
const btnTouchShadow = document.getElementById("btn-touch-shadow");

const params = new URLSearchParams(window.location.search);
let selectedRole = params.get("role") || "ayah";
let qualityMode = params.get("quality") === "low" ? "low" : "high";
selectQuality.value = qualityMode;

const ROLE_COLORS = {
  ayah: "#f59e0b",
  anak: "#38bdf8",
  pemanah: "#34d399",
};

const ROLE_LABELS = {
  ayah: "Ayah",
  anak: "Anak",
  pemanah: "Pemanah",
};

function syncRoleSelection(role) {
  selectedRole = role;
  roleCards.forEach((c) => c.classList.toggle("selected", c.dataset.role === role));
  if (!inputName.dataset.edited) {
    inputName.value = ROLE_LABELS[role] || "Petualang";
  }
}
roleCards.forEach((card) => {
  card.addEventListener("click", () => syncRoleSelection(card.dataset.role));
});
inputName.addEventListener("input", () => {
  inputName.dataset.edited = "1";
});
syncRoleSelection(selectedRole);

// --- THREE.JS RENDERER & SCENE ---
const renderer = new THREE.WebGLRenderer({
  antialias: qualityMode === "high",
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, qualityMode === "high" ? 1.75 : 1.0));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
viewport.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.2, 160);
camera.position.set(0, 10.5, 16.5);
camera.lookAt(0, 2.0, -1.0);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(
  new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.34, 0.55, 0.88)
);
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

function showBanner(text, duration = 3.2) {
  hudBanner.textContent = text;
  hudBanner.classList.remove("hidden");
  bannerTimer = duration;
}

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
  while (chatLog.children.length > 16) chatLog.removeChild(chatLog.firstChild);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function applyQuality(mode) {
  qualityMode = mode;
  const isHigh = mode === "high";
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isHigh ? 1.75 : 1.0));
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  if (hallApi) hallApi.setQuality(mode);
  btnQuality.textContent = isHigh ? "Kualitas: Tinggi" : "Kualitas: Rendah";
  selectQuality.value = mode;
}

btnQuality.addEventListener("click", () => applyQuality(qualityMode === "high" ? "low" : "high"));
selectQuality.addEventListener("change", () => applyQuality(selectQuality.value));
btnResetWave.addEventListener("click", () => room?.send("reset_wave"));
btnHint.addEventListener("click", () => room?.send("request_hint"));
btnResetPuzzle.addEventListener("click", () => room?.send("reset_puzzle"));
btnShadow.addEventListener("click", () => room?.send("toggle_shadow"));

// Chat UI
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
  b.addEventListener("click", () => {
    if (room) room.send("chat", { text: b.dataset.msg });
  });
});

// Keypad Modal UI
function updateKeypadDisplay() {
  const padded = (keypadBuffer + "___").slice(0, 3).split("").join(" ");
  keypadDisplay.textContent = padded;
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
  } else if (btn.dataset.action === "submit") {
    if (room && keypadBuffer.length === 3) {
      room.send("submit_code", { code: keypadBuffer });
      keypadModal.classList.add("hidden");
      keypadBuffer = "";
      updateKeypadDisplay();
    }
  }
});
btnKeypadClose.addEventListener("click", () => keypadModal.classList.add("hidden"));

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// --- INPUT HANDLING ---
const keys = new Set();
const touchState = {
  mx: 0,
  mz: 0,
  run: false,
  revive: false,
  jumpQueued: false,
  attackQueued: false,
  coopQueued: false,
  interactQueued: false,
};
let jumpQueued = false;
let attackQueued = false;
let coopQueued = false;
let interactQueued = false;

window.addEventListener("keydown", (e) => {
  if (document.activeElement && document.activeElement.tagName === "INPUT") return;
  keys.add(e.code);
  if (e.code === "Space") {
    e.preventDefault();
    jumpQueued = true;
  } else if (e.code === "KeyJ" || e.code === "Enter") {
    attackQueued = true;
  } else if (e.code === "KeyE" || e.code === "KeyK") {
    coopQueued = true;
  } else if (e.code === "KeyG") {
    interactQueued = true;
  } else if (e.code === "KeyQ" || e.code === "Tab") {
    e.preventDefault();
    room?.send("toggle_shadow");
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

renderer.domElement.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse" && e.button === 0 && room && keypadModal.classList.contains("hidden")) {
    attackQueued = true;
  }
});

const isTouchDevice =
  "ontouchstart" in window || navigator.maxTouchPoints > 0 || window.innerWidth < 820;

let joyPointerId = null;
let joyCenter = { x: 0, y: 0 };
const JOY_MAX = 42;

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
}

btnTouchJump.addEventListener("pointerdown", () => (touchState.jumpQueued = true));
btnTouchAttack.addEventListener("pointerdown", () => (touchState.attackQueued = true));
btnTouchCoop.addEventListener("pointerdown", () => (touchState.coopQueued = true));
btnTouchInteract.addEventListener("pointerdown", () => (touchState.interactQueued = true));
btnTouchShadow.addEventListener("pointerdown", () => room?.send("toggle_shadow"));
btnTouchRevive.addEventListener("pointerdown", () => (touchState.revive = true));
btnTouchRevive.addEventListener("pointerup", () => (touchState.revive = false));
btnTouchRevive.addEventListener("pointercancel", () => (touchState.revive = false));

function computeInput() {
  let mx = 0;
  let mz = 0;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;
  if (keys.has("KeyW") || keys.has("ArrowUp")) mz -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) mz += 1;

  if (Math.hypot(touchState.mx, touchState.mz) > 0.1) {
    mx = touchState.mx;
    mz = touchState.mz;
    touchState.run = Math.hypot(touchState.mx, touchState.mz) > 0.78;
  }

  const run = keys.has("ShiftLeft") || keys.has("ShiftRight") || touchState.run;
  const revive = keys.has("KeyF") || touchState.revive;
  const jump = jumpQueued || touchState.jumpQueued;
  const attack = attackQueued || touchState.attackQueued;
  const coop = coopQueued || touchState.coopQueued;
  const interact = interactQueued || touchState.interactQueued;

  jumpQueued = false;
  attackQueued = false;
  coopQueued = false;
  interactQueued = false;
  touchState.jumpQueued = false;
  touchState.attackQueued = false;
  touchState.coopQueued = false;
  touchState.interactQueued = false;

  return { mx, mz, run, revive, jump, attack, coop, interact };
}

// --- HUD & WORLD STATE SYNC ---
function renderHudState() {
  if (!room) return;
  hudRoom.textContent = room.state.roomCode || "KUIL01";

  const me = room.state.players.get(room.sessionId);
  const inShadow = Boolean(me?.inShadow);
  if (me?.role === "anak") {
    btnShadow.classList.remove("hidden");
    btnShadow.classList.toggle("active", inShadow);
    btnShadow.textContent = inShadow ? "Keluar Bayang (Q)" : "Dunia Bayang (Q)";
  } else {
    btnShadow.classList.add("hidden");
  }

  hudWorldDot.classList.toggle("shadow", inShadow);
  hudWorldTag.classList.toggle("shadow", inShadow);
  hudWorldTag.textContent = inShadow ? "Dunia Bayang" : "Dunia Cahaya";

  hallApi?.setShadowMode(inShadow);
  puzzleApi?.setLocalShadowState(inShadow, localShadowDigit);

  const pz = room.state.puzzle;
  if (pz) {
    hallApi?.setNorthGateOpen(Boolean(pz.northGateOpen));
    puzzleApi?.syncPuzzleState(pz);
    const mapDone = {
      block: pz.blockSolved,
      lever: pz.leverLatched,
      mirror: pz.mirrorSolved,
      bridge: pz.bridgeSolved,
      keypad: pz.keypadSolved,
    };
    Array.from(hudPuzzles.children).forEach((el) => {
      el.classList.toggle("done", Boolean(mapDone[el.dataset.pz]));
    });
  }

  const energy = room.state.teamEnergy ?? 0;
  hudEnergyFill.style.width = `${energy}%`;
  hudEnergyText.textContent = energy >= 100 ? "100% · SIAP!" : `${energy}%`;

  hudParty.innerHTML = "";
  room.state.players.forEach((p, id) => {
    const chip = document.createElement("div");
    chip.className =
      "party-chip" + (id === room.sessionId ? " me" : "") + (p.downed ? " downed" : "");
    const dot = document.createElement("span");
    dot.className = "party-dot";
    dot.style.background = ROLE_COLORS[p.role] || "#f0be67";

    const label = document.createElement("span");
    label.textContent = `${p.name} (${ROLE_LABELS[p.role] || p.role})${p.inShadow ? " [Bayang]" : ""}`;

    const hpSpan = document.createElement("span");
    hpSpan.className = "party-hp";
    hpSpan.textContent = p.downed ? "TOLONG!" : `${p.hp}/${p.maxHp}`;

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
    if (isTouchDevice) touchControls.classList.remove("hidden");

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
      if (data?.text) showBanner(data.text, 3.8);
    });

    room.onMessage("open_keypad", (data) => {
      if (!data?.bridgeSolved) {
        showBanner("Injak 2 Pelat Kembar di Altar bersama temanmu dulu!", 3.0);
        return;
      }
      if (data?.keypadSolved) {
        showBanner("Segel 3 Angka sudah terbuka!", 2.5);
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
          camShakeTimer = 0.14;
          camShakeAmp = 0.18;
        }
      } else if (ev.type === "smoke") {
        vfx.spawnSmokeCloud(ev.x, ev.y, ev.z);
      } else if (ev.type === "coop_blast") {
        const posList = (ev.participants || [])
          .map((id) => rigs.get(id)?.root?.position)
          .filter(Boolean);
        vfx.spawnCoopBlast(ev.x, ev.y, ev.z, posList);
        camShakeTimer = 0.28;
        camShakeAmp = 0.32;
        showBanner("✦ GELOMBANG CAHAYA KELUARGA! ✦", 2.4);
      } else if (ev.type === "coop_need_partner") {
        showBanner("Dekati temanmu untuk Jurus Gabungan!", 1.8);
      } else if (ev.type === "player_downed") {
        showBanner(`${ev.name} terjatuh! Dekati & tahan F untuk menolong!`, 3.0);
      } else if (ev.type === "player_revived") {
        vfx.spawnReviveBurst(ev.x, ev.y, ev.z);
        showBanner(`${ev.name} bangkit kembali!`, 2.0);
      } else if (ev.type === "shadow_shift") {
        vfx.spawnReviveBurst(ev.x, ev.y, ev.z);
        if (ev.playerId === room.sessionId) {
          showBanner(
            ev.inShadow
              ? "Dunia Bayang aktif! Jembatan Bayang & Prasasti Bayang terlihat."
              : "Kembali ke Dunia Cahaya.",
            2.6
          );
        }
      } else if (ev.type === "puzzle_solved") {
        showBanner(`✦ ${ev.text} ✦`, 3.4);
      } else if (ev.type === "all_puzzles_solved") {
        showBanner(`✦ SELAMAT! Segel Dua Dunia (${ev.code}) terbuka oleh ${ev.solver}! ✦`, 5.0);
      } else if (ev.type === "wave_start") {
        showBanner(`Gelombang ${ev.wave} muncul di Aula!`, 2.2);
      }
    });

    room.onStateChange(() => {
      room.state.players.forEach((p, id) => rigs.get(id)?.syncServerState(p));
      room.state.enemies.forEach((e, id) => enemyRigs.get(id)?.syncServerState(e));
      room.state.projectiles.forEach((pr) => vfx.syncProjectile(pr));
      renderHudState();
    });

    appendChatLine("Kuil", "anak", "Gunakan obrolan untuk saling memandu di Jembatan Bayang!");
    window.__GAME_READY__ = true;
    window.__ROOM__ = room;
  } catch (err) {
    console.error("Join failed:", err);
    lobbyStatus.textContent = "Gagal masuk room: " + (err?.message || err);
    btnJoin.disabled = false;
  }
}

btnJoin.addEventListener("click", () => joinTemple(inputName.value, selectedRole, inputRoom.value));

// --- SHARED CINEMATIC CO-OP CAMERA ---
const camTarget = new THREE.Vector3(0, 1.8, 1.5);
const camDesiredPos = new THREE.Vector3(0, 9.5, 15.5);

function updateSharedCamera(dt, elapsed) {
  if (rigs.size === 0) {
    const angle = Math.sin(elapsed * 0.18) * 0.35;
    camera.position.set(Math.sin(angle) * 14, 9.2, Math.cos(angle) * 15.5);
    camera.lookAt(0, 2.4, -2.5);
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
  const spread = Math.hypot(maxX - minX, maxZ - minZ);
  const zoomOut = THREE.MathUtils.clamp(spread * 0.45, 0, 9.0);

  const desiredLook = new THREE.Vector3(cx * 0.85, cy + 1.35, cz - 1.6);
  if (cz < -13.8) {
    // Chasm & Shadow Bridge: high crane shot that looks OVER the north wall (top ~y=9)
    camDesiredPos.set(cx * 0.6, cy + 13.5 + zoomOut * 0.4, cz + 8.5 + zoomOut * 0.5);
    desiredLook.set(cx * 0.9, cy + 0.6, cz - 2.2);
  } else {
    camDesiredPos.set(cx * 0.72, cy + 7.8 + zoomOut * 0.52, cz + 11.6 + zoomOut * 0.75);
  }

  const smooth = 1 - Math.exp(-4.5 * dt);
  camTarget.lerp(desiredLook, smooth);
  camera.position.lerp(camDesiredPos, smooth);

  if (camShakeTimer > 0) {
    camShakeTimer = Math.max(0, camShakeTimer - dt);
    camera.position.x += (Math.random() - 0.5) * camShakeAmp;
    camera.position.y += (Math.random() - 0.5) * camShakeAmp;
  }

  camera.lookAt(camTarget);
}

// --- MAIN LOOP ---
let lastTime = performance.now();
let inputAccum = 0;
let fpsFrames = 0;
let fpsTimer = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  const elapsed = now / 1000;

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

  if (room) {
    inputAccum += dt;
    if (inputAccum >= 1 / 30) {
      inputAccum = 0;
      room.send("input", computeInput());
    }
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
  lobbyStatus.textContent = "Memuat aset Dua Dunia, Teka-Teki & Karakter KayKit...";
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
