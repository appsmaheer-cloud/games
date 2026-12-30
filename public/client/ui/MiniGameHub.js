import * as THREE from "three";

// Family Party Mini-Game Hub UI + 3D Collectible Star Meshes
export class MiniGameHub {
  constructor(scene, sfx) {
    this.scene = scene;
    this.sfx = sfx;
    this.room = null;
    this.starGroup = new THREE.Group();
    this.starMeshes = new Map();
    scene.add(this.starGroup);
    this._mountDom();
  }

  _mountDom() {
    // 1. Mini-Game Hub Modal (3 Illustrated Party Game Cards!)
    this.modal = document.createElement("div");
    this.modal.id = "minigame-modal";
    this.modal.className = "keypad-modal hidden";
    this.modal.innerHTML = `
      <div class="mg-panel">
        <div class="col-header">
          <div class="col-title-block">
            <h3>🎉 Arena Mini-Game Keluarga</h3>
            <p class="cf-sub">Permainan pesta 3D ringan &amp; seru — skor tertinggi menang +45 XP &amp; Serpihan!</p>
          </div>
          <button id="btn-mg-close" class="col-close-btn" type="button">Tutup</button>
        </div>
        <div class="mg-cards">
          <div class="mg-card gold" data-mgid="star_dash">
            <div class="mg-ico">⭐</div>
            <strong>Lari Bintang</strong>
            <small>40 detik · Rebut Bintang Emas (+3 Bintang Besar!)</small>
            <button type="button" class="btn-primary mg-play-btn" data-mgplay="star_dash">Mainkan ▶</button>
          </div>
          <div class="mg-card blue" data-mgid="bumper_arena">
            <div class="mg-ico">💥</div>
            <strong>Benturan Arena</strong>
            <small>45 detik · Dorong &amp; rebut Bintang di tengah ring!</small>
            <button type="button" class="btn-primary mg-play-btn" data-mgplay="bumper_arena">Mainkan ▶</button>
          </div>
          <div class="mg-card purple" data-mgid="crystal_wave">
            <div class="mg-ico">💎</div>
            <strong>Hujan Kristal</strong>
            <small>35 detik · Tangkap Permata cepat bersama keluarga!</small>
            <button type="button" class="btn-primary mg-play-btn" data-mgplay="crystal_wave">Mainkan ▶</button>
          </div>
        </div>
        <button id="btn-mg-stop" type="button" class="hud-btn hidden" style="align-self:center;margin-top:6px">⏹ Hentikan Mini-Game</button>
      </div>
    `;
    document.body.appendChild(this.modal);

    // 2. Live Scoreboard Pill during active Mini-Game
    this.hudPill = document.createElement("div");
    this.hudPill.id = "minigame-hud-pill";
    this.hudPill.className = "mg-hud-pill hidden";
    document.body.appendChild(this.hudPill);

    // 3. Winner Banner
    this.winBanner = document.createElement("div");
    this.winBanner.className = "digimon-victory-card hidden";
    document.body.appendChild(this.winBanner);

    this.modal.querySelector("#btn-mg-close")?.addEventListener("click", () => this.modal.classList.add("hidden"));
    this.modal.querySelector("#btn-mg-stop")?.addEventListener("click", () => {
      this.room?.send("stop_minigame");
      this.modal.classList.add("hidden");
    });
    this.modal.querySelectorAll("[data-mgplay]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.room?.send("start_minigame", { gameId: btn.dataset.mgplay });
        this.modal.classList.add("hidden");
      });
    });
  }

  open() {
    this.modal.classList.remove("hidden");
  }

  bindRoom(room) {
    this.room = room;
    room.onMessage("minigame_state", (st) => {
      this.syncState(st);
    });
    room.onMessage("minigame_pickup", () => {
      this.sfx?.playSaveChime?.();
    });
    room.onMessage("minigame_finished", (res) => {
      this.sfx?.playVictory?.();
      this.winBanner.innerHTML = `
        <div class="dvc-badge">🏆 ${res.title} SELESAI!</div>
        <strong>Juara: ${res.winnerName} (${res.winnerScore} Poin) · +45 XP Keluarga!</strong>
      `;
      this.winBanner.classList.remove("hidden");
      clearTimeout(this._winTimer);
      this._winTimer = setTimeout(() => this.winBanner.classList.add("hidden"), 4500);
    });
  }

  syncState(st) {
    const active = Boolean(st?.active);
    this.hudPill.classList.toggle("hidden", !active);
    this.modal.querySelector("#btn-mg-stop")?.classList.toggle("hidden", !active);

    if (active) {
      const top = (st.board || [])
        .slice(0, 4)
        .map((r, i) => `<span>${i === 0 ? "👑" : "•"} ${r.name}: <b>${r.score}</b></span>`)
        .join(" ");
      this.hudPill.innerHTML = `<strong>🎉 ${st.title} · ${st.timeLeft}d</strong><div class="mg-scores">${top}</div>`;
    }

    // Sync 3D Star/Gem meshes
    const wantedIds = new Set((st?.stars || []).map((s) => s.id));
    for (const [id, m] of this.starMeshes.entries()) {
      if (!wantedIds.has(id)) {
        this.starGroup.remove(m);
        this.starMeshes.delete(id);
      }
    }
    for (const s of st?.stars || []) {
      if (!this.starMeshes.has(s.id)) {
        const isBig = s.value >= 3;
        const m = new THREE.Mesh(
          new THREE.OctahedronGeometry(isBig ? 0.52 : 0.34, 0),
          new THREE.MeshStandardMaterial({
            color: st.gameId === "crystal_wave" ? 0x38bdf8 : isBig ? 0xf59e0b : 0xfde047,
            emissive: st.gameId === "crystal_wave" ? 0x0284c7 : 0xd97706,
            emissiveIntensity: 0.9,
            metalness: 0.55,
            roughness: 0.18,
          })
        );
        m.position.set(s.x, 1.05, s.z);
        this.starGroup.add(m);
        this.starMeshes.set(s.id, m);
      }
    }
  }

  update(elapsed) {
    this.starMeshes.forEach((m, id) => {
      m.rotation.y = elapsed * 2.8;
      m.position.y = 1.02 + Math.sin(elapsed * 4.0 + id.length) * 0.22;
    });
  }
}
