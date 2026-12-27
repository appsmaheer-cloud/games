import { Client } from "colyseus.js";

const ENDPOINT = process.env.SERVER_URL || "ws://127.0.0.1:2567";
const ROOM_CODE = "TARUNG2";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERTION FAILED: " + msg);
}

async function run() {
  console.log("[Test Tahap 2] Menguji serangan 0ms (attack_now), 3 jenis musuh, jurus gabungan & tolong teman...");
  const c1 = new Client(ENDPOINT);
  const c2 = new Client(ENDPOINT);
  const c3 = new Client(ENDPOINT);

  const r1 = await c1.joinOrCreate("temple", { roomCode: ROOM_CODE, role: "ayah", name: "Ayah Budi" });
  const r2 = await c2.joinOrCreate("temple", { roomCode: ROOM_CODE, role: "anak", name: "Raka" });
  const r3 = await c3.joinOrCreate("temple", { roomCode: ROOM_CODE, role: "pemanah", name: "Sari" });

  const events = [];
  r1.onMessage("combat_event", (ev) => events.push(ev));
  r2.onMessage("combat_event", () => {});
  r3.onMessage("combat_event", () => {});

  await sleep(800);

  const kinds = new Set();
  let targetEnemy = null;
  r1.state.enemies.forEach((e) => {
    kinds.add(e.kind);
    if (!targetEnemy) targetEnemy = e;
  });
  assert(kinds.has("minion") && kinds.has("warrior") && kinds.has("mage"), "3 jenis musuh harus aktif");

  // Approach enemy & test instant attack_now 3-hit combo
  for (let i = 0; i < 20; i++) {
    const p1 = r1.state.players.get(r1.sessionId);
    const dx = targetEnemy.x - p1.x;
    const dz = targetEnemy.z - p1.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d < 1.5) break;
    r1.send("input", { mx: dx / d, mz: dz / d, run: true });
    r2.send("input", { mx: dx / d, mz: dz / d, run: true });
    await sleep(45);
  }
  r1.send("input", { mx: 0, mz: 0 });
  r2.send("input", { mx: 0, mz: 0 });

  const seenCombos = new Set();
  for (let step = 1; step <= 3; step++) {
    r1.send("attack_now", {});
    for (let k = 0; k < 7; k++) {
      await sleep(45);
      const cs = r1.state.players.get(r1.sessionId).comboStep;
      if (cs > 0) seenCombos.add(cs);
    }
  }
  assert(seenCombos.has(1) && seenCombos.has(2) && seenCombos.has(3), "Kombo cepat 1->2->3 harus tercatat");

  // Jurus Gabungan + Smoke defeat
  r1.send("debug_combat", { action: "fill_energy" });
  await sleep(80);
  r1.send("input", { mx: 0, mz: 0, coop: true });
  await sleep(950);

  assert(events.some((e) => e.type === "hit"), "Pukulan harus mengenai musuh");
  assert(events.some((e) => e.type === "coop_blast"), "Jurus gabungan harus aktif");
  assert(events.some((e) => e.type === "smoke"), "Musuh kalah harus menjadi asap");

  // Downed + Revive
  r2.send("debug_combat", { action: "force_down", targetId: r2.sessionId });
  await sleep(180);
  assert(r1.state.players.get(r2.sessionId).downed === true, "Anak harus masuk status downed");

  for (let i = 0; i < 40; i++) {
    const p1 = r1.state.players.get(r1.sessionId);
    const p2 = r1.state.players.get(r2.sessionId);
    if (!p2.downed) break;
    const dx = p2.x - p1.x;
    const dz = p2.z - p1.z;
    const d = Math.hypot(dx, dz) || 1;
    r1.send("input", { mx: d > 1.0 ? dx / d : 0, mz: d > 1.0 ? dz / d : 0, run: true, revive: true });
    await sleep(55);
  }
  assert(!r1.state.players.get(r2.sessionId).downed, "Teman jatuh harus berhasil ditolong");

  await r1.leave();
  await r2.leave();
  await r3.leave();
  console.log("[Test Tahap 2] LULUS!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
