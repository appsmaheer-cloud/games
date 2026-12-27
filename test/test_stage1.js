import { Client } from "colyseus.js";

const ENDPOINT = process.env.SERVER_URL || "ws://127.0.0.1:2567";
const ROOM_CODE = "UJI01";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERTION FAILED: " + msg);
}

async function run() {
  console.log("[Test Tahap 1] Menghubungkan 3 pemain ke", ENDPOINT);
  const c1 = new Client(ENDPOINT);
  const c2 = new Client(ENDPOINT);
  const c3 = new Client(ENDPOINT);

  const r1 = await c1.joinOrCreate("temple", { roomCode: ROOM_CODE, role: "ayah", name: "Ayah Budi" });
  const r2 = await c2.joinOrCreate("temple", { roomCode: ROOM_CODE, role: "anak", name: "Raka" });
  const r3 = await c3.joinOrCreate("temple", { roomCode: ROOM_CODE, role: "pemanah", name: "Sari" });
  for (const r of [r1, r2, r3]) r.onMessage("combat_event", () => {});

  await sleep(300);
  assert(r1.state.players.size === 3, "3 pemain harus terhubung di room yang sama");

  // Open courtyard gate & test seamless sprint from Hall floor up the grand staircase to the Balcony
  r1.send("debug_combat", { action: "clear_enemies" });
  r1.send("debug_combat", { action: "open_courtyard" });
  r2.send("debug_combat", { action: "teleport", x: 0.0, y: 0.15, z: 5.4 });
  await sleep(150);

  let climbedY = 0;
  let sawRun = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 2300) {
    r2.send("input", { mx: 0, mz: -1, run: true });
    r1.send("input", { mx: 0.3, mz: -0.8, run: false });
    r3.send("input", { mx: -0.3, mz: -0.8, run: false });
    await sleep(50);
    const cur2 = r1.state.players.get(r2.sessionId);
    if (cur2.y > climbedY) climbedY = cur2.y;
    if (cur2.anim === "run") sawRun = true;
  }
  r1.send("input", { mx: 0, mz: 0 });
  r2.send("input", { mx: 0, mz: 0 });
  r3.send("input", { mx: 0, mz: 0 });

  assert(sawRun, "Animasi sprint (run) harus responsif");
  assert(climbedY > 3.5, `Harus bisa naik tangga ke balkon (y>3.5), dapat ${climbedY.toFixed(2)}`);

  // Test nimble Jump & Land
  const beforeY = r1.state.players.get(r1.sessionId).y;
  let peakY = beforeY;
  r1.send("input", { mx: 0, mz: 0, jump: true });
  for (let i = 0; i < 20; i++) {
    await sleep(50);
    const y = r1.state.players.get(r1.sessionId).y;
    if (y > peakY) peakY = y;
  }
  const after1 = r1.state.players.get(r1.sessionId);
  assert(peakY > beforeY + 1.0 && after1.grounded, "Lompatan harus ringan & mendarat mulus");

  await r1.leave();
  await r2.leave();
  await r3.leave();
  console.log("[Test Tahap 1] LULUS!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
