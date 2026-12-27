import { Client } from "colyseus.js";

const ENDPOINT = process.env.SERVER_URL || "ws://127.0.0.1:2567";
const ROOM_CODE = "EMPATZONA3";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERTION FAILED: " + msg);
}

async function moveTowards(room, targetX, targetZ, maxSteps = 45) {
  for (let i = 0; i < maxSteps; i++) {
    const me = room.state.players.get(room.sessionId);
    const dx = targetX - me.x;
    const dz = targetZ - me.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.45) break;
    room.send("input", { mx: dx / dist, mz: dz / dist, run: dist > 1.8 });
    await sleep(45);
  }
  room.send("input", { mx: 0, mz: 0, run: false });
}

async function run() {
  console.log("[Test Tahap 3] Menguji Misi 4 Zona Berantai: Dorong+Tarik Balok & Drum, Tuas Cahaya, Jembatan Bayang & Segel...");
  const cAyah = new Client(ENDPOINT);
  const cAnak = new Client(ENDPOINT);

  const rAyah = await cAyah.joinOrCreate("temple", { roomCode: ROOM_CODE, role: "ayah", name: "Ayah Budi" });
  const rAnak = await cAnak.joinOrCreate("temple", { roomCode: ROOM_CODE, role: "anak", name: "Raka" });

  let shadowSecret = null;
  for (const r of [rAyah, rAnak]) {
    r.onMessage("combat_event", () => {});
    r.onMessage("puzzle_notice", () => {});
    r.onMessage("chat_msg", () => {});
    r.onMessage("shadow_secret", (s) => {
      if (r === rAnak) shadowSecret = s;
    });
  }

  rAyah.send("debug_combat", { action: "clear_enemies" });
  rAnak.send("toggle_shadow");
  await sleep(200);
  assert(shadowSecret?.shadowDigit === 7, "Anak harus menerima Angka Bayang (7)");

  // --- ZONA 1: Test PULL (Tarik) AND PUSH (Dorong) on Heavy Block (Ayah) + Rolling Drum (Anak) ---
  // Position Ayah south of block (-5.6, 21.1), PULL block south (+Z) first, then PUSH north (-Z) onto plate (-5.6, 13.6)!
  rAyah.send("debug_combat", { action: "teleport", x: -5.6, y: 0.15, z: 21.05 });
  await sleep(100);
  const startBlockZ = rAyah.state.puzzle.blockZ;
  for (let i = 0; i < 10; i++) {
    rAyah.send("input", { mx: 0, mz: 1, grab: true }); // TARIK MUNDUR!
    await sleep(45);
  }
  const pulledBlockZ = rAyah.state.puzzle.blockZ;
  assert(pulledBlockZ > startBlockZ + 0.4, `Balok harus bisa DITARIK mundur (awal=${startBlockZ}, tarik=${pulledBlockZ})`);
  console.log(`  -> Mekanik TARIK Balok lulus (z bergeser ${startBlockZ.toFixed(2)} -> ${pulledBlockZ.toFixed(2)})`);

  // Now push Block & Drum simultaneously onto Courtyard Plates!
  rAnak.send("debug_combat", { action: "teleport", x: 5.6, y: 0.15, z: 21.2 });
  await sleep(100);
  for (let i = 0; i < 145; i++) {
    if (rAyah.state.puzzle.courtyardGateOpen) break;
    if (!rAyah.state.puzzle.blockSolved) rAyah.send("input", { mx: 0, mz: -1 });
    if (!rAyah.state.puzzle.drumSolved) rAnak.send("input", { mx: 0, mz: -1 });
    await sleep(45);
  }
  rAyah.send("input", { mx: 0, mz: 0, grab: false });
  rAnak.send("input", { mx: 0, mz: 0, grab: false });
  assert(rAyah.state.puzzle.courtyardGateOpen === true, "Zona 1 (Balok + Drum -> Gerbang Halaman) harus terbuka!");
  console.log("  -> Zona 1 (Dorong/Tarik Balok & Drum -> Buka Gerbang Halaman) LULUS!");

  // Clear Hall wave spawned on courtyard gate open
  rAyah.send("debug_combat", { action: "clear_enemies" });

  // --- ZONA 2: Co-op Lever + Light Beam through Portcullis -> Mirror 2 -> Focus Crystal ---
  rAyah.send("debug_combat", { action: "teleport", x: -3.6, y: 0.15, z: 2.7 });
  await sleep(120);
  while (rAyah.state.puzzle.mirror1Step !== 2) {
    rAyah.send("input", { mx: 0, mz: 0, interact: true });
    await sleep(75);
  }

  // Ayah holds Lever (4.6, 4.4) so portcullis opens & Anak enters to rotate Mirror 2 + lock inner latch
  rAyah.send("debug_combat", { action: "teleport", x: 4.6, y: 0.15, z: 4.4 });
  rAnak.send("debug_combat", { action: "teleport", x: 9.2, y: 0.15, z: 0.4 });
  await sleep(160);
  assert(rAyah.state.puzzle.leverHeld && rAyah.state.puzzle.eastGateOpen, "Tuas harus membuka jeruji jalur cahaya");

  while (rAyah.state.puzzle.mirror2Step !== 7) {
    rAnak.send("input", { mx: 0, mz: 0, interact: true });
    await sleep(75);
  }
  assert(rAyah.state.puzzle.mirrorSolved && rAyah.state.puzzle.northGateOpen, "Sinar Cermin harus menembus jeruji & membuka Gerbang Utara");
  await moveTowards(rAnak, 9.5, -1.1, 20);
  assert(rAyah.state.puzzle.leverLatched === true, "Pengait dalam harus mengunci jalur cahaya terbuka");
  console.log("  -> Zona 2 (Kerja Sama Tuas Meneruskan Cahaya Cermin) LULUS!");

  // --- ZONA 3: Shadow Bridge Co-op Crossing ---
  rAnak.send("debug_combat", { action: "teleport", x: 0.0, y: 4.15, z: -13.2 });
  rAyah.send("debug_combat", { action: "teleport", x: 0.0, y: 4.15, z: -12.6 });
  await sleep(120);

  for (const [wx, wz] of [
    [0.0, -17.4],
    [-4.0, -17.6],
    [-4.0, -21.5],
    [1.4, -21.6],
    [1.4, -25.6],
  ]) {
    await Promise.all([moveTowards(rAnak, wx, wz, 32), moveTowards(rAyah, wx, wz, 34)]);
  }
  await Promise.all([moveTowards(rAnak, 2.4, -26.4, 18), moveTowards(rAyah, -2.4, -26.4, 18)]);
  await sleep(150);
  assert(rAyah.state.puzzle.bridgeSolved === true, "Zona 3 (Jembatan Bayang & 2 Pelat Kembar) harus aktif");
  console.log("  -> Zona 3 (Jembatan Bayang & Pelat Kembar) LULUS!");

  // --- ZONA 4: Pelataran Segel & 3-Digit Boss Gate Seal ---
  rAyah.send("debug_combat", { action: "clear_enemies" });
  await moveTowards(rAyah, 0.0, -35.6, 35);
  rAyah.send("submit_code", { code: "472" });
  await sleep(150);
  assert(rAyah.state.puzzle.keypadSolved === true, "Zona 4 (Segel 3 Angka Gerbang Bos) harus terbuka");
  console.log("  -> Zona 4 (Pelataran Segel & Gerbang Bos '472') LULUS!");

  await rAyah.leave();
  await rAnak.leave();
  console.log("[Test Tahap 3] SELURUH MISI 4 ZONA LULUS SEMPURNA!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
