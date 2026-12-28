import { Client } from "colyseus.js";

const HTTP_BASE = process.env.HTTP_URL || "http://127.0.0.1:2567";
const WS_BASE = process.env.SERVER_URL || "ws://127.0.0.1:2567";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERTION FAILED: " + msg);
}

async function apiJson(path, opts = {}) {
  const res = await fetch(HTTP_BASE + path, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function run() {
  console.log("[Test Tahap 5] Menguji Level Lengkap 6 Zona, Relik Rahasia, Bos 2-Fase Panglima Kabut Kuno & Simpan Trofi...");

  // 1. Verify /health reports stage 5
  const health = await apiJson("/health");
  assert(health.data.ok && health.data.stage === 5, `/health harus stage 5, dapat: ${JSON.stringify(health.data)}`);
  console.log("  -> /health stage 5 LULUS!");

  // 2. Register 2 authenticated family accounts (Ayah & Anak) + 3rd player Pemanah
  const stamp = Date.now().toString(36);
  const emailAyah = `ayah_bos_${stamp}@keluarga.id`;
  const emailAnak = `anak_bos_${stamp}@keluarga.id`;

  const regAyah = await apiJson("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email: emailAyah, password: "keluarga123", name: "Ayah Ksatria", preferredRole: "ayah" }),
  });
  const regAnak = await apiJson("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email: emailAnak, password: "keluarga123", name: "Anak Penyihir", preferredRole: "anak" }),
  });
  assert(regAyah.data.ok && regAnak.data.ok, "Registrasi akun keluarga harus berhasil");

  const roomCode = ("BOS" + stamp).toUpperCase().slice(0, 10);
  const c1 = new Client(WS_BASE);
  const c2 = new Client(WS_BASE);
  const c3 = new Client(WS_BASE);

  const rAyah = await c1.joinOrCreate("temple", {
    roomCode,
    role: "ayah",
    name: "Ayah Ksatria",
    authToken: regAyah.data.token,
  });
  const rAnak = await c2.joinOrCreate("temple", {
    roomCode,
    role: "anak",
    name: "Anak Penyihir",
    authToken: regAnak.data.token,
  });
  const rPemanah = await c3.joinOrCreate("temple", {
    roomCode,
    role: "pemanah",
    name: "Kakak Pemanah",
  });

  const events = [];
  for (const r of [rAyah, rAnak, rPemanah]) {
    r.onMessage("puzzle_notice", () => {});
    r.onMessage("shadow_secret", () => {});
  }
  rAyah.onMessage("combat_event", (ev) => events.push(ev));
  rAnak.onMessage("combat_event", () => {});
  rPemanah.onMessage("combat_event", () => {});

  await sleep(200);
  assert(rAyah.state.players.size === 3, "Harus ada 3 pemain di room ekspedisi lengkap");

  // 3. Test Secret East Relic Chest (+25 Max HP for whole party!)
  const maxHpBefore = rAyah.state.players.get(rAyah.sessionId).maxHp;
  rAyah.send("debug_combat", { action: "clear_enemies" });
  rAyah.send("debug_combat", { action: "teleport", x: 10.2, y: 0.15, z: -7.8 });
  await sleep(250);
  const maxHpAfter = rAyah.state.players.get(rAyah.sessionId).maxHp;
  assert(rAyah.state.puzzle.secretRelicFound === true, "Relik Rahasia Timur harus ditemukan");
  assert(maxHpAfter === maxHpBefore + 25, `Max HP tim harus naik +25 (${maxHpBefore} -> ${maxHpAfter})`);
  console.log("  -> Jalan Rahasia Timur & Peti Relik Keluarga (+25 Max HP) LULUS!");

  // 4. Unlock Boss Door & Fast-Travel to Zona 6 Singgasana Bos
  rAyah.send("debug_combat", { action: "open_boss_door" });
  await sleep(150);
  rAyah.send("fast_travel", { zone: 6 });
  rAnak.send("fast_travel", { zone: 6 });
  rPemanah.send("fast_travel", { zone: 6 });
  await sleep(350);

  assert(rAyah.state.puzzle.bossActive === true, "Panglima Kabut Kuno harus bangkit saat tim masuk Zona 6");
  assert(rAyah.state.puzzle.bossHp === 420 && rAyah.state.puzzle.bossMaxHp === 420, "HP awal Bos harus 420");
  assert(rAyah.state.puzzle.bossPhase === 1, "Fase awal Bos harus Fase 1");
  console.log("  -> Fast-Travel Peta Dunia ke Zona 6 & Kebangkitan Bos Panglima Kabut Kuno LULUS!");

  // 5. Damage Boss down to <= 210 HP -> Verify Phase 2 + Shadow Shield + Minions!
  rAyah.send("debug_combat", { action: "damage_boss", dmg: 225 });
  await sleep(300);
  assert(rAyah.state.puzzle.bossPhase === 2, "Bos harus masuk Fase 2 saat HP <= 50%");
  assert(rAyah.state.puzzle.bossShield === true, "Perisai Kabut Bayang Fase 2 harus aktif");
  assert(events.some((e) => e.type === "boss_phase2"), "Event boss_phase2 harus terkirim");
  assert(rAyah.state.enemies.size >= 3, "Bos Fase 2 harus memanggil pengawal tengkorak");
  console.log("  -> Bos Fase 2 (Perisai Kabut Bayang + Panggilan Pengawal) LULUS!");

  // 6. Anak enters Dunia Bayang near Boss to shatter Shadow Mist Shield!
  let bossPos = { x: 0, z: -50.5 };
  rAyah.state.enemies.forEach((en) => {
    if (en.kind === "boss") bossPos = { x: en.x, z: en.z };
  });
  rAnak.send("debug_combat", { action: "teleport", x: bossPos.x, y: 4.15, z: bossPos.z + 2.5 });
  await sleep(120);
  rAnak.send("toggle_shadow");
  await sleep(300);
  assert(rAyah.state.puzzle.bossShield === false, "Aura Dunia Bayang Anak harus memecahkan Perisai Bos!");
  assert(events.some((e) => e.type === "boss_shield_break"), "Event boss_shield_break harus terkirim");
  console.log("  -> Pemecahan Perisai Bos oleh Dunia Bayang Anak LULUS!");

  // 7. Finish off Boss -> Verify bloodless smoke dissolution, Kristal Cahaya restored, & account trophy saved!
  rAyah.send("debug_combat", { action: "damage_boss", dmg: 300 });
  await sleep(1400); // Wait for 1.1s boss death animation -> smoke burst
  assert(rAyah.state.puzzle.bossDefeated === true, "bossDefeated harus true");
  assert(rAyah.state.puzzle.bossActive === false, "bossActive harus false setelah kalah");
  assert(rAyah.state.puzzle.chapter === 7, "Chapter harus 7 (Tamat / Kristal Cahaya Pulih)");
  assert(events.some((e) => e.type === "boss_victory"), "Event boss_victory harus terkirim");
  assert(
    events.some((e) => e.type === "smoke" && e.kind === "boss"),
    "Bos harus lenyap menjadi asap cahaya tanpa darah"
  );

  const meAyah = await apiJson("/api/auth/me", {
    headers: { Authorization: `Bearer ${regAyah.data.token}` },
  });
  assert(
    meAyah.data.ok && meAyah.data.user.bossesDefeated >= 1 && meAyah.data.user.xp >= 190,
    "Trofi kemenangan Bos & XP harus tersimpan di akun email"
  );
  console.log("  -> Kemenangan Bos Tanpa Darah (Asap Cahaya) & Simpan Trofi Akun LULUS!");

  await rAyah.leave();
  await rAnak.leave();
  await rPemanah.leave();
  console.log("[Test Tahap 5] SEMUA PENGUJIAN TAHAP 5 LULUS SEMPURNA!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
