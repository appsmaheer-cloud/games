import { Client } from "colyseus.js";

const ENDPOINT = process.env.SERVER_URL || "ws://127.0.0.1:2567";
const ROOM_CODE = "TARUNG2";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERTION FAILED: " + msg);
}

async function run() {
  console.log("[Test Tahap 2] Menghubungkan 3 pemain ke", ENDPOINT);
  const c1 = new Client(ENDPOINT);
  const c2 = new Client(ENDPOINT);
  const c3 = new Client(ENDPOINT);

  const r1 = await c1.joinOrCreate("temple", { roomCode: ROOM_CODE, role: "ayah", name: "Ayah Budi" });
  const r2 = await c2.joinOrCreate("temple", { roomCode: ROOM_CODE, role: "anak", name: "Raka" });
  const r3 = await c3.joinOrCreate("temple", { roomCode: ROOM_CODE, role: "pemanah", name: "Sari" });

  const events = [];
  r1.onMessage("combat_event", (ev) => events.push(ev));

  await sleep(900); // wait for enemy spawn animation to complete

  // 1. Verify 3 distinct enemy archetypes exist in the hall
  const kinds = new Set();
  r1.state.enemies.forEach((e) => kinds.add(e.kind));
  console.log("  -> Jenis musuh aktif:", Array.from(kinds).join(", "), `(total=${r1.state.enemies.size})`);
  assert(kinds.has("minion") && kinds.has("warrior") && kinds.has("mage"), "Harus ada 3 jenis musuh (minion, warrior, mage)");

  // 2. Move Ayah directly up to the nearest floor enemy and execute 3-hit combo
  let targetEnemy = null;
  r1.state.enemies.forEach((e) => {
    if (e.y < 1.5 && !targetEnemy) targetEnemy = e;
  });
  for (let i = 0; i < 22; i++) {
    const p1 = r1.state.players.get(r1.sessionId);
    const dx = targetEnemy.x - p1.x;
    const dz = targetEnemy.z - p1.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d < 1.4) break;
    r1.send("input", { mx: dx / d, mz: dz / d, run: true });
    r2.send("input", { mx: dx / d, mz: dz / d, run: true });
    await sleep(50);
  }
  r1.send("input", { mx: 0, mz: 0, run: false });
  r2.send("input", { mx: 0, mz: 0, run: false });
  r2.onMessage("combat_event", () => {});
  r3.onMessage("combat_event", () => {});

  const seenCombos = new Set();
  for (let step = 1; step <= 3; step++) {
    r1.send("input", { mx: 0, mz: 0, attack: true });
    for (let k = 0; k < 8; k++) {
      await sleep(55);
      const p1 = r1.state.players.get(r1.sessionId);
      if (p1.comboStep > 0) seenCombos.add(p1.comboStep);
    }
  }
  console.log("  -> Langkah kombo tercatat:", Array.from(seenCombos).join(" -> "));
  assert(seenCombos.has(1) && seenCombos.has(2) && seenCombos.has(3), "Kombo 3 pukulan beruntun (1->2->3) harus berjalan");

  // 3. Trigger Co-op Jurus Gabungan between Ayah & Anak and defeat enemies into smoke
  r1.send("debug_combat", { action: "fill_energy" });
  await sleep(100);
  r1.send("input", { mx: 0, mz: 0, coop: true });
  await sleep(1100); // allow dying enemies to emit smoke event

  const sawCoop = events.some((e) => e.type === "coop_blast");
  const sawHit = events.some((e) => e.type === "hit");
  const sawSmoke = events.some((e) => e.type === "smoke");
  console.log(`  -> Event tarung: hit=${sawHit}, coop_blast=${sawCoop}, smoke=${sawSmoke}, defeated=${r1.state.enemiesDefeated}`);
  assert(sawHit, "Pukulan harus mengenai musuh secara otoritatif di server");
  assert(sawCoop, "Jurus gabungan harus berhasil dipicu bersama teman dekat");
  assert(sawSmoke && r1.state.enemiesDefeated >= 1, "Musuh kalah harus berubah menjadi asap");

  // 4. Test Downed & Teammate Revive ("Teman jatuh bisa ditolong")
  r2.send("debug_combat", { action: "force_down", targetId: r2.sessionId });
  await sleep(200);
  let p2 = r1.state.players.get(r2.sessionId);
  assert(p2.downed === true && p2.anim === "downed", "Anak harus masuk status jatuh (downed)");
  console.log("  -> Anak jatuh (downed=true), Ayah mendekat & menahan tombol Tolong (F)...");

  // Move Ayah right onto Anak's position and hold revive
  for (let i = 0; i < 45; i++) {
    p2 = r1.state.players.get(r2.sessionId);
    const p1 = r1.state.players.get(r1.sessionId);
    if (!p2.downed) break;
    const dx = p2.x - p1.x;
    const dz = p2.z - p1.z;
    const d = Math.hypot(dx, dz);
    r1.send("input", {
      mx: d > 1.0 ? dx / d : 0,
      mz: d > 1.0 ? dz / d : 0,
      run: true,
      revive: true,
    });
    await sleep(60);
  }
  r1.send("input", { mx: 0, mz: 0, revive: false });
  await sleep(150);

  p2 = r1.state.players.get(r2.sessionId);
  const sawRevive = events.some((e) => e.type === "player_revived");
  console.log(`  -> Setelah ditolong: downed=${p2.downed}, hp=${p2.hp}/${p2.maxHp}, sawRevive=${sawRevive}`);
  assert(!p2.downed && p2.hp > 0 && sawRevive, "Teman yang jatuh harus berhasil bangkit setelah ditolong");

  await r1.leave();
  await r2.leave();
  await r3.leave();
  console.log("[Test Tahap 2] SEMUA PENGUJIAN TARUNG & TOLONG TEMAN LULUS!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
