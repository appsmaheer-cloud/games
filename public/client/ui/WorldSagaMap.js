/**
 * Full 5-World Expedition Saga Map & High-Contrast Cartographic Blueprint Renderer
 * Shows the complete 5-Realm, 30-Chapter Main Campaign + 15 Family Side Quests
 * (not just 3 scenes!), with crystal-clear dark-ink contrast on warm parchment/pearl cards.
 */

export const SAGA_WORLDS = [
  {
    id: "kastil_tua",
    num: 1,
    name: "Dunia 1: Kastil Tua",
    badge: "Aktif · 10 Tahap + 3 Sampingan",
    unlocked: true,
    themeBg: "#f6efe2",
    themeAccent: "#b45309",
    summary: "10 Tahapan Ekspedisi Kastil Tua — mulai dari Prasasti, Balik Balok Rune 90°, Arena Gelombang, Sinar Cermin, Peti Relik, Jurang Bayang, Segel 3 Angka, Kuis Keluarga, hingga Duel Bos & Ujian Juara!",
    chapters: [
      { chapter: 1, reqChap: 1, zone: 1, title: "Tahap 1 — Baca Prasasti & Balik Balok 90°", desc: "Baca Prasasti Gerbang, balik Balok Rune 90° ke lambang ☀ SURYA di Pelat Emas & gulirkan Drum ke Pelat Biru." },
      { chapter: 2, reqChap: 1, zone: 1, action: "wave1", title: "Tahap 2 — Arena Penjaga Pelataran (RPG)", desc: "Latih Mode Tarung RPG Taktis (OP, Jurus Peran, & ★ FINISH!) melawan Gelombang Penjaga Pelataran." },
      { chapter: 3, reqChap: 2, zone: 2, title: "Tahap 3 — Aula Pilar & Sinar 2 Cermin", desc: "Satu pemain menahan Tuas Timur agar jeruji turun sementara teman memutar 2 Cermin ke Kristal Fokus." },
      { chapter: 4, reqChap: 2, zone: 2, title: "Tahap 4 — Buruan Peti Relik & Pasukan Aula", desc: "Temukan Peti Relik tersembunyi di sudut Aula Pilar (+25 Max HP permanen & Kostum) sambil menumpas penjaga." },
      { chapter: 5, reqChap: 3, zone: 3, title: "Tahap 5 — Jurang Jembatan Bayang", desc: "Anak masuk Dunia Bayang [Q] untuk melihat jembatan tak kasat mata & memandu keluarga ke 2 Pelat Kembar." },
      { chapter: 6, reqChap: 4, zone: 4, title: "Tahap 6 — Pelataran Segel 3 Angka", desc: "Kalahkan pasukan elit pelataran & pecahkan Kunci 3 Angka gabungan Dunia Cahaya, Bayang, dan Kristal." },
      { chapter: 7, reqChap: 5, zone: 5, title: "Tahap 7 — Segel Ilmu Pintu Bos", desc: "Buka 2 Segel Soal Pelajaran bersama keluarga (satu membaca soal, anggota lain memilih jawaban)." },
      { chapter: 8, reqChap: 6, zone: 6, title: "Tahap 8 — Singgasana Panglima Kabut", desc: "Taklukkan Bos Panglima Kabut Kuno (Fase 1 & Perisai Bayang Fase 2) untuk memulihkan Kristal Cahaya!" },
      { chapter: 9, reqChap: 1, zone: 1, action: "wave_elite", title: "Tahap 9 — Ujian Juara Kastil (Gelombang 4-6-8)", desc: "Tantangan tempur beruntun 3 gelombang penuh + Duel Bos untuk panen XP & Serpihan Tempa +5!" },
      { chapter: 10, reqChap: 1, zone: 1, action: "campfire", title: "Tahap 10 — Api Unggun Syukur & Gerbang Dunia 2", desc: "Berkumpul di Api Unggun Keluarga untuk memulihkan tim & bersiap menuju Dunia 2: Hutan Kabut." },
    ],
    sideQuests: [
      { id: "side1", prop: "secretRelicFound", title: "Sampingan 1 — Peti Relik Rahasia", desc: "Temukan & buka Peti Relik tersembunyi di Aula Pilar (+25 Max HP tim & Kosmetik)." },
      { id: "side2", prop: "sideWavesCleared", title: "Sampingan 2 — Ksatria Pelataran", desc: "Menangkan pertarungan gelombang penjaga Kastil Tua bersama keluarga (+45 XP)." },
      { id: "side3", prop: "sideCampfireDone", title: "Sampingan 3 — Api Unggun Syukur", desc: "Beristirahat di Api Unggun Keluarga & sampaikan ucapan terima kasih (+40 XP & +20 Serpihan)." },
    ],
  },
  {
    id: "hutan_kabut",
    num: 2,
    name: "Dunia 2: Hutan Kabut",
    badge: "Ekspedisi Bab 7–12",
    unlocked: false,
    reqText: "Terbuka setelah menamatkan Dunia 1 (Bab 6: Panglima Kabut)",
    themeBg: "#ecfdf5",
    themeAccent: "#15803d",
    summary: "Rimba lentera kuno yang diselimuti kabut ilusi — menara akar raksasa, jembatan ayun, dan Penjaga Pohon Purba.",
    chapters: [
      { chapter: 7, title: "Bab 7 — Pos Lentera Perbatasan", desc: "Nyalakan 3 Lentera Suci untuk menyingkap jalur kabut menuju Jembatan Akar." },
      { chapter: 8, title: "Bab 8 — Lembah Akar Berbisik", desc: "Buka pintu air kayu bersama Ayah & panah lentera gantung bersama Kakak/Adik." },
      { chapter: 9, title: "Bab 9 — Rawa Cermin Bulan", desc: "Gunakan penglihatan Bayang Anak untuk membedakan pijakan batu asli dari bayangan air." },
      { chapter: 10, title: "Bab 10 — Kuil Lumut Zamrud", desc: "Ibu menerjemahkan 3 Prasasti Herbal Kuno untuk meracik penawar kabut tidur." },
      { chapter: 11, title: "Bab 11 — Puncak Kanopi Angin", desc: "Pertahankan lift kayu raksasa dari sergapan pasukan kerangka pemanah hutan." },
      { chapter: 12, title: "Bab 12 — Bos: Raksasa Akar Kabut", desc: "Arena Taktis melawan Penjaga Hutan Purba & pemulihan Kristal Cahaya Kedua." },
    ],
    sideQuests: [
      { id: "hk_s1", title: "Sampingan 4 — Kebun Herbal Ibu", desc: "Kumpulkan 3 bunga cahaya di tepi sungai hutan." },
      { id: "hk_s2", title: "Sampingan 5 — Sarang Burung Lentera", desc: "Bantu burung penjaga kembali ke menara lonceng kayu." },
      { id: "hk_s3", title: "Sampingan 6 — Kemah Rimba Keluarga", desc: "Momen syukur keluarga di bawah pohon lentera purba." },
    ],
  },
  {
    id: "tebing_naga",
    num: 3,
    name: "Dunia 3: Tebing Naga",
    badge: "Ekspedisi Bab 13–18",
    unlocked: false,
    reqText: "Terbuka setelah menyelesaikan Dunia 2: Hutan Kabut",
    themeBg: "#fff7ed",
    themeAccent: "#c2410c",
    summary: "Jalur pegunungan berangin kencang dengan kincir batu kuno, kereta tambang kristal, dan Altar Angin Tinggi.",
    chapters: [
      { chapter: 13, title: "Bab 13 — Tangga Seribu Angin", desc: "Gunakan perisai Ayah untuk menahan hembusan badai tebing bagi anggota keluarga." },
      { chapter: 14, title: "Bab 14 — Kincir Batu Raksasa", desc: "Putar & kunci 2 roda gigi menara agar jembatan gantung terangkat." },
      { chapter: 15, title: "Bab 15 — Terowongan Kereta Tambang", desc: "Arahkan tuas rel secara bergantian saat melintasi jurang batu merah." },
      { chapter: 16, title: "Bab 16 — Menara Suar Awan", desc: "Pantulkan sinar matahari puncak gunung menembus 3 menara pengawas." },
      { chapter: 17, title: "Bab 17 — Gerbang Sisik Kuno", desc: "Pecahkan teka-teki prasasti sejarah & berhitung di gerbang puncak." },
      { chapter: 18, title: "Bab 18 — Bos: Naga Penjaga Awan", desc: "Pertarungan taktis udara-darat untuk memurnikan Kristal Cahaya Ketiga." },
    ],
    sideQuests: [
      { id: "tn_s1", title: "Sampingan 7 — Penambang Tua", desc: "Buka jalur batu yang tertimbun menggunakan Balok Rune." },
      { id: "tn_s2", title: "Sampingan 8 — Latihan Panah Angin", desc: "Tembak 5 sasaran bergerak di tepi ngarai." },
      { id: "tn_s3", title: "Sampingan 9 — Api Unggun Puncak Awan", desc: "Beristirahat memandang matahari terbit bersama keluarga." },
    ],
  },
  {
    id: "gua_kristal",
    num: 4,
    name: "Dunia 4: Gua Kristal",
    badge: "Ekspedisi Bab 19–24",
    unlocked: false,
    reqText: "Terbuka setelah menyelesaikan Dunia 3: Tebing Naga",
    themeBg: "#eff6ff",
    themeAccent: "#1d4ed8",
    summary: "Jaringan gua bawah tanah berkilau tempat gema nada dan prisma kristal membuka jembatan cahaya.",
    chapters: [
      { chapter: 19, title: "Bab 19 — Muara Danau Bercahaya", desc: "Seberangi rakit batu dengan menyeimbangkan beban 4 pahlawan." },
      { chapter: 20, title: "Bab 20 — Aula Prisma Pelangi", desc: "Pecah 1 berkas sinar putih menjadi 3 warna menuju gerbang kristal." },
      { chapter: 21, title: "Bab 21 — Lorong Gema Nada", desc: "Pukul pilar kristal sesuai urutan nada prasasti yang dibaca Ibu." },
      { chapter: 22, title: "Bab 22 — Jembatan Kristal Bayang", desc: "Padukan wujud Dunia Cahaya & Dunia Bayang secara bersamaan." },
      { chapter: 23, title: "Bab 23 — Segel Sains Bawah Tanah", desc: "Jawab teka-teki pengetahuan alam untuk menonaktifkan perisai kristal." },
      { chapter: 24, title: "Bab 24 — Bos: Golem Prisma Purba", desc: "Hancurkan inti pantulan bayang & amankan Kristal Cahaya Keempat." },
    ],
    sideQuests: [
      { id: "gk_s1", title: "Sampingan 10 — Serpihan Bintang", desc: "Kumpulkan deposit serpihan langka untuk menempa senjata +5." },
      { id: "gk_s2", title: "Sampingan 11 — Geode Rahasia", desc: "Pecahkan dinding retak menuju ruang jubah legendaris." },
      { id: "gk_s3", title: "Sampingan 12 — Kemah Danau Kristal", desc: "Renungan hangat keluarga di tepi air bercahaya." },
    ],
  },
  {
    id: "istana_bayangan",
    num: 5,
    name: "Dunia 5: Istana Bayangan",
    badge: "Puncak Saga Bab 25–30",
    unlocked: false,
    reqText: "Terbuka setelah keempat Kristal Cahaya terkumpul",
    themeBg: "#f5f3ff",
    themeAccent: "#6d28d9",
    summary: "Benteng terakhir tempat Dunia Cahaya dan Dunia Bayang menyatu — ujian kerja sama penuh seluruh keluarga.",
    chapters: [
      { chapter: 25, title: "Bab 25 — Pelataran Gerhana", desc: "Gabungkan ke-4 peran keluarga untuk membuka Gerbang Gerhana Agung." },
      { chapter: 26, title: "Bab 26 — Menara Jam Dua Waktu", desc: "Sinkronkan Balok Rune & tuas lonceng antara dimensi Cahaya dan Bayang." },
      { chapter: 27, title: "Bab 27 — Galeri Cermin Bintang", desc: "Rangkai 4 cermin bertingkat melintasi balkon istana." },
      { chapter: 28, title: "Bab 28 — Jembatan Kepercayaan", desc: "Ujian pemanduan keluarga melintasi labirin lantai bayang." },
      { chapter: 29, title: "Bab 29 — Prasasti Agung Walidain", desc: "Segel kebijaksanaan terakhir tentang bakti & kasih sayang keluarga." },
      { chapter: 30, title: "Bab 30 — Bos Akhir: Raja Kabut Kelam", desc: "Pertarungan puncak 3 fase & penyatuan Mahkota Kristal Cahaya!" },
    ],
    sideQuests: [
      { id: "ib_s1", title: "Sampingan 13 — Relik Ksatria Leluhur", desc: "Buka zirah pusaka emas murni untuk seluruh peran." },
      { id: "ib_s2", title: "Sampingan 14 — Arena Juara Keluarga", desc: "Tantangan gelombang elit tanpa satu pun anggota tumbang." },
      { id: "ib_s3", title: "Sampingan 15 — Api Unggun Kemenangan", desc: "Perayaan penutup ekspedisi keluarga Laskar Birrul Walidain." },
    ],
  },
];

let selectedWorldId = "kastil_tua";

export function drawCartographicWorldCanvas(ctx, w, h, { worldId, pz, room, rigs, enemyRigs, roleColors }) {
  ctx.clearRect(0, 0, w, h);

  // Warm Illustrated Parchment / Architectural Blueprint background (high contrast, zero pitch-black void!)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#f8f1e1");
  bg.addColorStop(1, "#ede1c9");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle cartographic grid lines
  ctx.strokeStyle = "rgba(138, 109, 59, 0.14)";
  ctx.lineWidth = 1;
  for (let gx = 24; gx < w; gx += 28) {
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
  }
  for (let gy = 24; gy < h; gy += 28) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
  }

  // Decorative map border
  ctx.strokeStyle = "#b79258";
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  if (worldId !== "kastil_tua") {
    const world = SAGA_WORLDS.find((x) => x.id === worldId) || SAGA_WORLDS[1];
    ctx.fillStyle = "#4a3720";
    ctx.font = "800 15px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(world.name, w / 2, 42);

    // Draw stylized connected 6-node expedition trail!
    const pts = [
      [w * 0.5, h - 48],
      [w * 0.3, h - 112],
      [w * 0.68, h - 178],
      [w * 0.34, h - 244],
      [w * 0.64, h - 308],
      [w * 0.5, 68],
    ];
    ctx.strokeStyle = "rgba(180, 83, 9, 0.45)";
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();
    ctx.setLineDash([]);

    pts.forEach(([px, py], idx) => {
      const ch = world.chapters[idx];
      ctx.fillStyle = idx === 5 ? "#fef3c7" : "#ffffff";
      ctx.strokeStyle = world.themeAccent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#172033";
      ctx.font = "800 11px Segoe UI, sans-serif";
      ctx.fillText(`B${ch.chapter}`, px, py + 4);

      ctx.fillStyle = "#334155";
      ctx.font = "700 10px Segoe UI, sans-serif";
      ctx.fillText(ch.title.replace(/^Bab \d+ — /, ""), px, py + 29);
    });
    return;
  }

  // World 1: Kastil Tua Architectural Blueprint (Z in [-61..+29], North at top)
  const toX = (wx) => ((wx + 14) / 28) * (w - 24) + 12;
  const toY = (wz) => ((wz - -63) / 94) * (h - 28) + 14;

  const zones = [
    { label: "Bab 6: Singgasana Bos", minX: -10, maxX: 10, minZ: -60.4, maxZ: -39.8, open: Boolean(pz?.bossDoorOpen), fill: "#fde68a", stroke: "#b45309" },
    { label: "Bab 5: Segel Ilmu", minX: -8, maxX: 8, minZ: -39.8, maxZ: -33, open: Boolean(pz?.keypadSolved), fill: "#e0e7ff", stroke: "#4338ca" },
    { label: "Bab 4: Pelataran Segel", minX: -8, maxX: 8, minZ: -33, maxZ: -24.6, open: Boolean(pz?.bridgeSolved), fill: "#dbeafe", stroke: "#1d4ed8" },
    { label: "Bab 3: Jurang Bayang", minX: -6, maxX: 6, minZ: -24.6, maxZ: -14, open: Boolean(pz?.northGateOpen), fill: "#e0f2fe", stroke: "#0369a1" },
    { label: "Bab 2: Aula Pilar & Cermin", minX: -12, maxX: 12, minZ: -14, maxZ: 10.1, open: Boolean(pz?.courtyardGateOpen), fill: "#dcfce7", stroke: "#15803d" },
    { label: "Bab 1: Halaman & Balok Rune", minX: -12, maxX: 12, minZ: 10.1, maxZ: 27.6, open: true, fill: "#fef3c7", stroke: "#b45309" },
  ];

  for (const z of zones) {
    const x1 = toX(z.minX);
    const y1 = toY(z.minZ);
    const zw = toX(z.maxX) - x1;
    const zh = toY(z.maxZ) - y1;
    ctx.fillStyle = z.open ? z.fill : "rgba(148, 163, 184, 0.24)";
    ctx.strokeStyle = z.open ? z.stroke : "#94a3b8";
    ctx.lineWidth = z.open ? 2 : 1.3;
    ctx.fillRect(x1, y1, zw, zh);
    ctx.strokeRect(x1, y1, zw, zh);

    ctx.fillStyle = z.open ? "#172033" : "#64748b";
    ctx.font = "800 10.5px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText((z.open ? "" : "🔒 ") + z.label, x1 + zw / 2, y1 + zh / 2 + 4);
  }

  // Active Mission Star
  let objZ = 19.6;
  if (pz?.bossDoorOpen) objZ = -54.0;
  else if (pz?.keypadSolved) objZ = -38.0;
  else if (pz?.bridgeSolved) objZ = -36.2;
  else if (pz?.northGateOpen) objZ = -26.4;
  else if (pz?.courtyardGateOpen) objZ = 1.6;

  ctx.fillStyle = "#d97706";
  ctx.font = "bold 16px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("★", toX(0), toY(objZ) + 5);

  // Enemies
  enemyRigs?.forEach((er) => {
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(toX(er.root.position.x), toY(er.root.position.z), 3.6, 0, Math.PI * 2);
    ctx.fill();
  });

  // Live Family Players
  if (room) {
    room.state.players.forEach((p, id) => {
      const rig = rigs.get(id);
      const px = rig ? rig.root.position.x : p.x;
      const pzPos = rig ? rig.root.position.z : p.z;
      ctx.fillStyle = roleColors[p.role] || "#2563eb";
      ctx.beginPath();
      ctx.arc(toX(px), toY(pzPos), 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#172033";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    });
  }
}

export function renderFullSagaWorldModal({
  room,
  worldmapCanvas,
  worldmapCtx,
  wmMissionsContainer,
  rigs,
  enemyRigs,
  roleColors,
  onClose,
}) {
  if (!room || !wmMissionsContainer) return;
  const pz = room.state.puzzle;
  const curChap = pz?.chapter || 1;
  const world = SAGA_WORLDS.find((w) => w.id === selectedWorldId) || SAGA_WORLDS[0];

  drawCartographicWorldCanvas(worldmapCtx, worldmapCanvas.width, worldmapCanvas.height, {
    worldId: world.id,
    pz,
    room,
    rigs,
    enemyRigs,
    roleColors,
  });

  wmMissionsContainer.innerHTML = "";

  // 1. 5-Realm World Selector Tabs (shows all 5 Worlds = 30 Main Chapters + 15 Side Quests!)
  const tabsWrap = document.createElement("div");
  tabsWrap.className = "saga-world-tabs";
  SAGA_WORLDS.forEach((wItem) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className =
      "saga-world-tab" +
      (wItem.id === world.id ? " active" : "") +
      (!wItem.unlocked && !(wItem.num === 2 && pz?.bossDefeated) ? " locked-world" : "");
    btn.innerHTML = `
      <span class="swt-num">Dunia ${wItem.num}</span>
      <strong>${wItem.name.replace(/^Dunia \d+: /, "")}</strong>
    `;
    btn.addEventListener("click", () => {
      selectedWorldId = wItem.id;
      renderFullSagaWorldModal({
        room,
        worldmapCanvas,
        worldmapCtx,
        wmMissionsContainer,
        rigs,
        enemyRigs,
        roleColors,
        onClose,
      });
    });
    tabsWrap.appendChild(btn);
  });
  wmMissionsContainer.appendChild(tabsWrap);

  // 2. World Summary Banner
  const summaryBox = document.createElement("div");
  summaryBox.className = "saga-world-summary";
  const isWorldUnlocked = world.unlocked || (world.num === 2 && pz?.bossDefeated);
  summaryBox.innerHTML = `
    <div class="sws-top">
      <strong>${world.name}</strong>
      <span class="sws-badge">${isWorldUnlocked ? world.badge : "🔒 " + world.badge}</span>
    </div>
    <p>${world.summary}</p>
    ${!isWorldUnlocked && world.reqText ? `<div class="sws-req">Syarat Buka: ${world.reqText}</div>` : ""}
  `;
  wmMissionsContainer.appendChild(summaryBox);

  // 3. Main Chapters List (6 Chapters per World -> 30 Total Chapters!)
  const hMain = document.createElement("h4");
  hMain.className = "saga-sec-title";
  hMain.textContent = `Tahapan Utama ${world.name} (${world.chapters.length} Tahap — Total Saga 34+ Tahap)`;
  wmMissionsContainer.appendChild(hMain);

  const mainList = document.createElement("div");
  mainList.className = "wm-chapter-list";

  world.chapters.forEach((ch) => {
    const inWorld1 = world.id === "kastil_tua";
    const reqC = ch.reqChap || ch.chapter;
    const isDone =
      inWorld1 &&
      !ch.action &&
      (curChap > reqC || (reqC === 6 && pz?.bossDefeated));
    const isActive = inWorld1 && (Boolean(ch.action) || (curChap === reqC && !pz?.bossDefeated));
    const canTravel = inWorld1 && curChap >= reqC;

    const row = document.createElement("div");
    row.className = "wm-chap-item" + (isDone ? " done" : isActive ? " active" : " locked");

    const info = document.createElement("div");
    info.className = "wm-chap-info";
    const prefix = isDone ? "✓ " : isActive ? "▶ " : "🔒 ";
    info.innerHTML = `<strong>${prefix}${ch.title}</strong><small>${ch.desc}</small>`;
    row.appendChild(info);

    if (canTravel && (ch.zone || ch.action)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "saga-travel-btn";
      btn.textContent = ch.action === "wave1" || ch.action === "wave_elite" ? "⚔️ Mulai Arena" : ch.action === "campfire" ? "🔥 Buka" : "Ke Lokasi";
      btn.addEventListener("click", () => {
        if (ch.action === "wave1") room.send("start_gauntlet", { wave: 1, zone: "courtyard" });
        else if (ch.action === "wave_elite") room.send("start_gauntlet", { wave: 2, zone: "courtyard" });
        else if (ch.action === "campfire") window.__OPEN_CAMPFIRE__?.();
        else room.send("fast_travel", { zone: ch.zone });
        onClose?.();
      });
      row.appendChild(btn);
    }
    mainList.appendChild(row);
  });
  wmMissionsContainer.appendChild(mainList);

  // 4. Side Quests List (3 Side Quests per World -> 15 Total Side Quests!)
  const hSide = document.createElement("h4");
  hSide.className = "saga-sec-title";
  hSide.style.marginTop = "10px";
  hSide.textContent = `Misi Sampingan Keluarga (3 Misi di ${world.name.replace(/^Dunia \d+: /, "")})`;
  wmMissionsContainer.appendChild(hSide);

  const sideList = document.createElement("div");
  sideList.className = "wm-chapter-list";
  world.sideQuests.forEach((sq) => {
    const done = world.id === "kastil_tua" && sq.prop ? Boolean(pz?.[sq.prop]) : false;
    const row = document.createElement("div");
    row.className = "wm-chap-item" + (done ? " done" : world.id === "kastil_tua" ? " active" : " locked");
    row.innerHTML = `<div class="wm-chap-info"><strong>${done ? "✓ " : world.id === "kastil_tua" ? "◎ " : "🔒 "}${sq.title}</strong><small>${sq.desc}</small></div>`;
    sideList.appendChild(row);
  });
  wmMissionsContainer.appendChild(sideList);
}
