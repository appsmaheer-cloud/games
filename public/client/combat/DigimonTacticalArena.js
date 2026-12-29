import * as THREE from "three";

/**
 * Digimon World PS1 Style Controllable 3D Tactical Arena & Floating Damage Numbers
 * - Materializes a glowing 3D cyber-rune Encounter Ring on the floor + 3D Target Reticle under the locked enemy.
 * - Players STILL freely move, dodge, jump, and flank in real-time 3D while issuing PS1 Tactical Commands:
 *   [1] Serang · [2] Jurus Peran (25 OP) · [3] Bertahan (+OP) · [4] Ramuan (25 OP) · [R] ★ FINISH!
 * - Projects crisp floating damage/heal numbers & PS1 Victory Fanfare banner!
 */
const ROLE_SKILL_LABELS = {
  ayah: "Tebasan Surya",
  ibu: "Doa Zamrud",
  tabib: "Doa Zamrud",
  anak: "Tombak Bayang",
  kakak: "Hujan Panah",
  pemanah: "Hujan Panah",
};

const ENEMY_NAMES = {
  minion: "Kerangka Penjaga",
  ranged: "Pemanah Tulang",
  brute: "Ksatria Perisai Kuno",
  boss: "Panglima Kabut Kuno",
};

export class DigimonTacticalArena {
  constructor(scene, camera, sfx) {
    this.scene = scene;
    this.camera = camera;
    this.sfx = sfx;
    this.modeEnabled = true; // Default ON: controllable PS1 Digimon RPG tactical encounter mode!
    this.inEncounter = false;
    this.op = 70;
    this.lockedEnemyId = null;
    this.arenaCenter = new THREE.Vector3();
    this.finishChimePlayed = false;
    this.popups = [];

    // 1. 3D Glowing Tactical Encounter Ring (radius 8.2m)
    this.ringGroup = new THREE.Group();
    this.ringGroup.visible = false;
    const outerGeo = new THREE.RingGeometry(7.85, 8.2, 48);
    outerGeo.rotateX(-Math.PI / 2);
    this.outerMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ringGroup.add(new THREE.Mesh(outerGeo, this.outerMat));

    const innerGeo = new THREE.RingGeometry(7.45, 7.56, 48);
    innerGeo.rotateX(-Math.PI / 2);
    this.innerMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ringGroup.add(new THREE.Mesh(innerGeo, this.innerMat));
    this.scene.add(this.ringGroup);

    // 2. 3D Spinning Target Reticle under locked enemy
    this.reticleGroup = new THREE.Group();
    this.reticleGroup.visible = false;
    const retGeo = new THREE.RingGeometry(0.68, 0.86, 24);
    retGeo.rotateX(-Math.PI / 2);
    this.retMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.reticleGroup.add(new THREE.Mesh(retGeo, this.retMat));
    this.scene.add(this.reticleGroup);

    // 3. Build Lightweight DOM Layer (Target Bar, PS1 Command Deck, Mode Toggle & Floating Popups)
    this._mountDom();
  }

  _mountDom() {
    this.popupLayer = document.createElement("div");
    this.popupLayer.className = "dmg-popup-layer";
    document.body.appendChild(this.popupLayer);

    // Top-Center Locked Enemy HP Bar (PS1 Digimon Style)
    this.targetHud = document.createElement("div");
    this.targetHud.id = "digimon-target-hud";
    this.targetHud.className = "digimon-target-hud hidden";
    this.targetHud.innerHTML = `
      <div class="dth-head">
        <span class="dth-tag">ARENA RPG</span>
        <strong id="dth-name">Kerangka Penjaga</strong>
        <span id="dth-hp-txt" class="dth-hp-txt">100/100</span>
        <button id="btn-dth-cycle" type="button" class="dth-cycle-btn" title="Ganti Target [Tab]">⇄ Target</button>
      </div>
      <div class="dth-bar"><div id="dth-fill" class="dth-fill"></div></div>
    `;
    document.body.appendChild(this.targetHud);

    // Bottom-Center Controllable PS1 Tactical Command Deck
    this.deckEl = document.createElement("div");
    this.deckEl.id = "digimon-cmd-deck";
    this.deckEl.className = "digimon-cmd-deck hidden";
    this.deckEl.innerHTML = `
      <div class="dcd-op-row">
        <span class="dcd-mode-lbl">KONTROL BEBAS + KOMANDO RPG</span>
        <div class="dcd-op-track"><div id="dcd-op-fill" class="dcd-op-fill" style="width:70%"></div></div>
        <strong id="dcd-op-txt" class="dcd-op-txt">70 OP</strong>
      </div>
      <div class="dcd-btns">
        <button type="button" class="dcd-btn" data-tcmd="strike">
          <span class="dcd-key">1</span>
          <span class="dcd-lbl">⚔️ Serang</span>
        </button>
        <button type="button" class="dcd-btn skill" data-tcmd="skill" id="btn-dcd-skill">
          <span class="dcd-key">2</span>
          <span class="dcd-lbl" id="dcd-skill-lbl">⚡ Tebasan Surya</span>
          <small>25 OP</small>
        </button>
        <button type="button" class="dcd-btn" data-tcmd="guard">
          <span class="dcd-key">3</span>
          <span class="dcd-lbl">🛡️ Tangkis</span>
          <small>+18 OP</small>
        </button>
        <button type="button" class="dcd-btn" data-tcmd="potion">
          <span class="dcd-key">4</span>
          <span class="dcd-lbl">🧪 Ramuan</span>
          <small>25 OP</small>
        </button>
        <button type="button" class="dcd-btn finish hidden" data-tcmd="finish" id="btn-dcd-finish">
          <span class="dcd-key">R</span>
          <span class="dcd-lbl">★ FINISH!</span>
        </button>
      </div>
    `;
    document.body.appendChild(this.deckEl);

    // PS1 Victory Fanfare Banner
    this.victoryCard = document.createElement("div");
    this.victoryCard.className = "digimon-victory-card hidden";
    this.victoryCard.innerHTML = `
      <div class="dvc-badge">★ PERTARUNGAN SELESAI ★</div>
      <strong id="dvc-title">Arena Bersih! Keluarga Mendapat XP &amp; Serpihan</strong>
    `;
    document.body.appendChild(this.victoryCard);

    this.targetHud.querySelector("#btn-dth-cycle")?.addEventListener("click", () => this.cycleTarget());
    this.deckEl.querySelectorAll("[data-tcmd]").forEach((btn) => {
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.sendCommand(btn.dataset.tcmd);
      });
    });

    window.addEventListener("keydown", (e) => {
      if (!this.room || !this.modeEnabled || !this.inEncounter) return;
      if (document.activeElement && ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
      if (e.code === "Digit1") this.sendCommand("strike");
      else if (e.code === "Digit2") this.sendCommand("skill");
      else if (e.code === "Digit3") this.sendCommand("guard");
      else if (e.code === "Digit4") this.sendCommand("potion");
      else if (e.code === "KeyR") this.sendCommand("finish");
      else if (e.code === "Tab") {
        e.preventDefault();
        this.cycleTarget();
      }
    });
  }

  bindRoom(room) {
    this.room = room;
    room.onMessage("tactical_op", (d) => {
      if (typeof d?.op === "number") this.op = d.op;
    });
    room.onMessage("tactical_event", (ev) => {
      if (!ev) return;
      if (ev.type === "skill_cast" || ev.type === "finish_cast") {
        this.spawnPopup(ev.x, (ev.y || 1) + 0.9, ev.z, `${ev.skillName}! -${ev.damage}`, ev.type === "finish_cast" ? "finish" : "skill");
        if (ev.heal > 0) {
          this.spawnPopup(ev.x, (ev.y || 1) + 1.45, ev.z, `+${ev.heal} HP`, "heal");
        }
      } else if (ev.type === "potion_heal") {
        this.spawnPopup(ev.x, ev.y, ev.z, `+${ev.heal} HP`, "heal");
      } else if (ev.type === "guard_stance") {
        this.spawnPopup(ev.x, ev.y, ev.z, ev.label, "guard");
      }
    });
  }

  toggleMode() {
    this.modeEnabled = !this.modeEnabled;
    if (!this.modeEnabled) {
      this.inEncounter = false;
      this.ringGroup.visible = false;
      this.reticleGroup.visible = false;
      this.targetHud.classList.add("hidden");
      this.deckEl.classList.add("hidden");
    }
    return this.modeEnabled;
  }

  sendCommand(command) {
    if (!this.room) return;
    this.sfx?.playTacticalCommand?.();
    this.room.send("tactical_command", {
      command,
      targetId: this.lockedEnemyId,
    });
  }

  cycleTarget() {
    if (!this.room) return;
    const ids = Array.from(this.room.state.enemies.keys());
    if (ids.length === 0) return;
    const curIdx = ids.indexOf(this.lockedEnemyId);
    this.lockedEnemyId = ids[(curIdx + 1) % ids.length];
    this.sfx?.playTacticalCommand?.();
  }

  spawnPopup(x, y, z, text, kind = "dmg") {
    const el = document.createElement("div");
    el.className = `dmg-pop ${kind}`;
    el.textContent = text;
    this.popupLayer.appendChild(el);
    this.popups.push({
      el,
      worldPos: new THREE.Vector3(x, y, z),
      age: 0,
      life: kind === "finish" ? 1.25 : 0.95,
    });
  }

  update(dt, elapsed, localRig, enemyRigs) {
    // Step floating 3D popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.age += dt;
      if (p.age >= p.life) {
        p.el.remove();
        this.popups.splice(i, 1);
        continue;
      }
      const proj = p.worldPos.clone();
      proj.y += p.age * 1.15;
      proj.project(this.camera);
      if (proj.z > 1) {
        p.el.style.display = "none";
      } else {
        const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;
        p.el.style.display = "block";
        p.el.style.transform = `translate(-50%, -50%) translate(${sx.toFixed(0)}px, ${sy.toFixed(0)}px)`;
        p.el.style.opacity = String(Math.max(0, 1 - Math.pow(p.age / p.life, 2)));
      }
    }

    if (!this.room || !localRig || !this.modeEnabled) {
      this.ringGroup.visible = false;
      this.reticleGroup.visible = false;
      this.targetHud.classList.add("hidden");
      this.deckEl.classList.add("hidden");
      return;
    }

    const me = this.room.state.players.get(this.room.sessionId);
    if (!me || me.downed) {
      this.deckEl.classList.add("hidden");
      this.targetHud.classList.add("hidden");
      return;
    }

    // Update skill button label for active hero role
    const skLbl = document.getElementById("dcd-skill-lbl");
    if (skLbl) skLbl.textContent = `⚡ ${ROLE_SKILL_LABELS[me.role] || "Jurus Peran"}`;

    // Client-side smooth OP visual interpolation (+10.5/s matching server)
    this.op = Math.min(100, this.op + dt * 10.5);

    // Find nearest / locked enemy within 10.5m
    const myPos = localRig.root.position;
    let nearestId = null;
    let nearestDist = 10.5;
    this.room.state.enemies.forEach((en, eid) => {
      const d = Math.hypot(en.x - myPos.x, en.z - myPos.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearestId = eid;
      }
    });

    if (this.lockedEnemyId && !this.room.state.enemies.has(this.lockedEnemyId)) {
      this.lockedEnemyId = null;
    }
    if (!this.lockedEnemyId && nearestId) {
      this.lockedEnemyId = nearestId;
    }
    if (this.lockedEnemyId) {
      const lockedEn = this.room.state.enemies.get(this.lockedEnemyId);
      if (lockedEn && Math.hypot(lockedEn.x - myPos.x, lockedEn.z - myPos.z) > 13.5) {
        this.lockedEnemyId = nearestId;
      }
    }

    const activeEnemy = this.lockedEnemyId ? this.room.state.enemies.get(this.lockedEnemyId) : null;
    const wasInEncounter = this.inEncounter;
    this.inEncounter = Boolean(activeEnemy);

    if (this.inEncounter && !wasInEncounter) {
      this.arenaCenter.set(
        (myPos.x + activeEnemy.x) * 0.5,
        myPos.y + 0.04,
        (myPos.z + activeEnemy.z) * 0.5
      );
      this.sfx?.setAtmosphere?.("tactical");
    } else if (!this.inEncounter && wasInEncounter) {
      // Encounter cleared -> Show crisp PS1 Victory Banner for 2.4s!
      this.finishChimePlayed = false;
      const inShadow = Boolean(me.inShadow);
      this.sfx?.setAtmosphere?.(this.room.state.puzzle?.bossActive ? "boss" : inShadow ? "shadow" : "light");
      if (this.room.state.enemies.size === 0) {
        this.victoryCard.classList.remove("hidden");
        clearTimeout(this._vicTimer);
        this._vicTimer = setTimeout(() => this.victoryCard.classList.add("hidden"), 2500);
      }
    }

    // Hide tactical bars if a full-screen modal (Bag / World Map / Inscription) is open
    const modalOpen =
      !document.getElementById("collection-modal")?.classList.contains("hidden") ||
      !document.getElementById("worldmap-modal")?.classList.contains("hidden") ||
      !document.getElementById("inscription-modal")?.classList.contains("hidden");

    this.ringGroup.visible = this.inEncounter;
    this.reticleGroup.visible = this.inEncounter;
    this.targetHud.classList.toggle("hidden", !this.inEncounter || modalOpen);
    this.deckEl.classList.toggle("hidden", !this.inEncounter || modalOpen);

    if (!this.inEncounter || !activeEnemy) return;

    // Follow battle midpoint gently so the PS1 Encounter Ring frames the fight
    this.arenaCenter.lerp(
      new THREE.Vector3((myPos.x + activeEnemy.x) * 0.5, myPos.y + 0.04, (myPos.z + activeEnemy.z) * 0.5),
      1 - Math.exp(-2.5 * dt)
    );
    this.ringGroup.position.copy(this.arenaCenter);
    this.ringGroup.rotation.y = elapsed * 0.25;
    this.outerMat.opacity = 0.42 + Math.sin(elapsed * 3.0) * 0.12;

    const eRig = enemyRigs.get(this.lockedEnemyId);
    const ex = eRig ? eRig.root.position.x : activeEnemy.x;
    const ey = eRig ? eRig.root.position.y : activeEnemy.y;
    const ez = eRig ? eRig.root.position.z : activeEnemy.z;
    this.reticleGroup.position.set(ex, ey + 0.06, ez);
    this.reticleGroup.rotation.y = -elapsed * 2.4;
    const pulse = 1 + Math.sin(elapsed * 6) * 0.08;
    this.reticleGroup.scale.set(pulse, 1, pulse);

    // Update Top Enemy HUD
    const dthName = document.getElementById("dth-name");
    const dthHpTxt = document.getElementById("dth-hp-txt");
    const dthFill = document.getElementById("dth-fill");
    const hpPct = Math.max(0, Math.min(100, Math.round((activeEnemy.hp / Math.max(1, activeEnemy.maxHp)) * 100)));
    if (dthName) dthName.textContent = ENEMY_NAMES[activeEnemy.kind] || "Penjaga Kuno";
    if (dthHpTxt) dthHpTxt.textContent = `${Math.max(0, Math.round(activeEnemy.hp))}/${activeEnemy.maxHp}`;
    if (dthFill) dthFill.style.width = `${hpPct}%`;

    // Update OP Bar & Digimon PS1 "★ FINISH!" Prompt!
    const opInt = Math.round(this.op);
    const opFill = document.getElementById("dcd-op-fill");
    const opTxt = document.getElementById("dcd-op-txt");
    if (opFill) opFill.style.width = `${opInt}%`;
    if (opTxt) opTxt.textContent = `${opInt} OP`;

    const finishReady =
      activeEnemy.hp <= Math.max(30, activeEnemy.maxHp * 0.42) ||
      (this.room.state.teamEnergy || 0) >= 100;
    const btnFin = document.getElementById("btn-dcd-finish");
    if (btnFin) {
      btnFin.classList.toggle("hidden", !finishReady);
      if (finishReady && !this.finishChimePlayed) {
        this.finishChimePlayed = true;
        this.sfx?.playFinishReady?.();
      }
    }
  }
}
