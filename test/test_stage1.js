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
  r1.onMessage("combat_event", () => {});
  r2.onMessage("combat_event", () => {});
  r3.onMessage("combat_event", () => {});

  await sleep(400);

  assert(r1.roomId === r2.roomId && r2.roomId === r3.roomId, "Ketiga pemain harus di room yang sama");
  assert(r1.state.players.size === 3, `Jumlah pemain harus 3, dapat ${r1.state.players.size}`);

  const p1 = r1.state.players.get(r1.sessionId);
  const p2 = r1.state.players.get(r2.sessionId);
  const p3 = r1.state.players.get(r3.sessionId);
  console.log("  -> 3 Pemain terhubung:", p1.name, p1.role, "|", p2.name, p2.role, "|", p3.name, p3.role);

  // Test 1: Walk & Run acceleration + smooth turn
  const startZ2 = p2.z;
  const climbStart = Date.now();
  let climbedY = 0;
  let sawRun = false;

  // Player 2 (Anak) runs straight North (-Z) from z=5.4 up the central staircase to the balcony (y ~ 4.0)
  while (Date.now() - climbStart < 2800) {
    r2.send("input", { mx: 0, mz: -1, run: true, jump: false });
    r1.send("input", { mx: 0.4, mz: -0.6, run: false, jump: false });
    r3.send("input", { mx: -0.5, mz: -0.5, run: false, jump: false });
    await sleep(60);
    const cur2 = r1.state.players.get(r2.sessionId);
    if (cur2.y > climbedY) climbedY = cur2.y;
    if (cur2.anim === "run") sawRun = true;
  }

  r1.send("input", { mx: 0, mz: 0, run: false, jump: false });
  r2.send("input", { mx: 0, mz: 0, run: false, jump: false });
  r3.send("input", { mx: 0, mz: 0, run: false, jump: false });
  await sleep(300);

  const after2 = r1.state.players.get(r2.sessionId);
  console.log(`  -> Anak bergerak dari z=${startZ2.toFixed(2)} ke z=${after2.z.toFixed(2)}, y=${after2.y.toFixed(2)} (maxY=${climbedY.toFixed(2)}), sawRun=${sawRun}`);
  assert(sawRun, "Animasi run harus aktif saat berlari");
  assert(climbedY > 3.2, `Pemain harus bisa naik tangga ke balkon (y>3.2), dapat ${climbedY.toFixed(2)}`);

  // Test 2: Jump & Land on Player 1
  const beforeJumpY = r1.state.players.get(r1.sessionId).y;
  let peakJumpY = beforeJumpY;
  let sawJumpAnim = false;
  r1.send("input", { mx: 0, mz: 0, run: false, jump: true });
  for (let i = 0; i < 20; i++) {
    await sleep(50);
    const cur1 = r1.state.players.get(r1.sessionId);
    if (cur1.y > peakJumpY) peakJumpY = cur1.y;
    if (cur1.anim === "jump_start" || cur1.anim === "jump_idle") sawJumpAnim = true;
  }
  const landed1 = r1.state.players.get(r1.sessionId);
  console.log(`  -> Ayah lompat: y awal=${beforeJumpY.toFixed(2)}, puncak=${peakJumpY.toFixed(2)}, mendarat=${landed1.y.toFixed(2)}, grounded=${landed1.grounded}`);
  assert(peakJumpY > beforeJumpY + 0.8, "Lompatan harus mengangkat karakter > 0.8m");
  assert(sawJumpAnim, "Animasi lompat harus aktif");
  assert(landed1.grounded, "Pemain harus mendarat kembali dengan grounded=true");

  await r1.leave();
  await r2.leave();
  await r3.leave();
  console.log("[Test Tahap 1] SEMUA PENGUJIAN 3 PEMAIN LULUS!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
