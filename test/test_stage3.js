import { Client } from "colyseus.js";

const ENDPOINT = process.env.SERVER_URL || "ws://127.0.0.1:2567";
const ROOM_CODE = "DUADUNIA3";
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
    room.send("input", { mx: dx / dist, mz: dz / dist, run: dist > 1.6 });
    await sleep(50);
  }
  room.send("input", { mx: 0, mz: 0, run: false });
}

async function run() {
  console.log("[Test Tahap 3] Menguji 2 pemain (Ayah + Anak) menyelesaikan 5 teka-teki Dua Dunia...");
  const cAyah = new Client(ENDPOINT);
  const cAnak = new Client(ENDPOINT);

  const rAyah = await cAyah.joinOrCreate("temple", { roomCode: ROOM_CODE, role: "ayah", name: "Ayah Budi" });
  const rAnak = await cAnak.joinOrCreate("temple", { roomCode: ROOM_CODE, role: "anak", name: "Raka" });

  const notices = [];
  let shadowSecret = null;
  const chats = [];

  for (const r of [rAyah, rAnak]) {
    r.onMessage("combat_event", () => {});
    r.onMessage("puzzle_notice", (d) => notices.push(d.text));
    r.onMessage("chat_msg", (m) => chats.push(m));
    r.onMessage("shadow_secret", (s) => {
      if (r === rAnak) shadowSecret = s;
    });
  }

  // Clear Wave 1 skeletons so we can deterministically test every puzzle mechanic
  rAyah.send("debug_combat", { action: "clear_enemies" });
  await sleep(250);

  // 0. Test Hint button & Shadow World role exclusivity
  rAyah.send("request_hint");
  rAyah.send("toggle_shadow"); // Should be denied for Ayah!
  rAnak.send("toggle_shadow"); // Should succeed for Anak!
  await sleep(250);

  assert(rAyah.state.players.get(rAyah.sessionId).inShadow === false, "Ayah tidak boleh masuk Dunia Bayang");
  assert(rAnak.state.players.get(rAnak.sessionId).inShadow === true, "Anak harus bisa masuk Dunia Bayang");
  assert(shadowSecret && shadowSecret.shadowDigit === 7, "Anak harus menerima Angka Rahasia Bayang (7)");
  assert(notices.some((t) => t.includes("Petunjuk")), "Tombol petunjuk harus memberi arahan");
  console.log("  -> Dunia Bayang eksklusif Anak lulus (Angka Bayang =", shadowSecret.shadowDigit, ")");

  // 1. PUZZLE 1: Heavy Block -> Anak cannot push, Ayah pushes onto Golden Plate
  rAnak.send("debug_combat", { action: "teleport", x: -8.4, y: 0.15, z: 6.45 });
  await sleep(100);
  for (let i = 0; i < 8; i++) {
    rAnak.send("input", { mx: 0, mz: -1, run: false });
    await sleep(50);
  }
  rAnak.send("input", { mx: 0, mz: 0 });
  assert(Math.abs(rAyah.state.puzzle.blockZ - 4.6) < 0.05, "Anak tidak boleh kuat mendorong Balok Raksasa");

  rAyah.send("debug_combat", { action: "teleport", x: -8.4, y: 0.15, z: 6.45 });
  await sleep(100);
  let sawPushAnim = false;
  for (let i = 0; i < 110; i++) {
    if (rAyah.state.puzzle.blockSolved) break;
    rAyah.send("input", { mx: 0, mz: -1, run: false });
    await sleep(50);
    if (rAyah.state.players.get(rAyah.sessionId).anim === "push") sawPushAnim = true;
  }
  rAyah.send("input", { mx: 0, mz: 0 });
  assert(sawPushAnim, "Animasi dorong balok (push) harus aktif pada Ayah");
  assert(rAyah.state.puzzle.blockSolved === true, "Teka-teki 1 (Balok ke Pelat) harus selesai");
  console.log("  -> Teka-teki 1 (Dorong Balok Raksasa oleh Ayah) LULUS!");

  // 2. PUZZLE 2: Ayah holds Lever while Anak crosses East Gate to step on Inner Latch
  rAyah.send("debug_combat", { action: "teleport", x: 5.0, y: 0.15, z: 4.2 });
  await sleep(150);
  assert(rAyah.state.puzzle.leverHeld && rAyah.state.puzzle.eastGateOpen, "Tuas ditahan Ayah harus membuka Gerbang Timur");

  rAnak.send("debug_combat", { action: "teleport", x: 5.8, y: 0.15, z: 1.6 });
  await sleep(100);
  await moveTowards(rAnak, 9.5, 1.6, 35);
  await sleep(150);
  assert(rAyah.state.puzzle.leverLatched === true, "Teka-teki 2 (Tuas + Pengait Seberang) harus terkunci terbuka");
  console.log("  -> Teka-teki 2 (Tuas Ditahan & Teman Menyeberang) LULUS!");

  // 3. PUZZLE 4: Rotate Mirror 1 & Mirror 2 to reflect sunbeam into Focus Crystal -> Opens North Gate!
  rAyah.send("debug_combat", { action: "teleport", x: -3.6, y: 0.15, z: 2.8 });
  rAnak.send("debug_combat", { action: "teleport", x: 9.2, y: 0.15, z: 0.5 });
  await sleep(150);

  while (rAyah.state.puzzle.mirror1Step !== 2) {
    rAyah.send("input", { mx: 0, mz: 0, interact: true });
    await sleep(90);
  }
  while (rAyah.state.puzzle.mirror2Step !== 7) {
    rAnak.send("input", { mx: 0, mz: 0, interact: true });
    await sleep(90);
  }
  await sleep(150);
  assert(rAyah.state.puzzle.mirrorSolved === true, "Teka-teki 4 (Cermin Cahaya ke Kristal) harus selesai");
  assert(rAyah.state.puzzle.northGateOpen === true, "Gerbang Balkon Utara harus terbuka setelah 3 puzzle aula selesai");
  console.log("  -> Teka-teki 4 (Pantulan 2 Cermin -> Kristal Fokus & Gerbang Utara) LULUS!");

  // 4. PUZZLE 3: Anak guides Ayah via Chat across the zig-zag Shadow Bridge to Twin Altar Plates
  rAnak.send("chat", { text: "Ayah ikuti jalur: tengah, belok kiri di tengah jurang, lalu ke kanan!" });
  await sleep(120);
  assert(chats.some((c) => c.text.includes("belok kiri")), "Obrolan panduan keluarga harus terkirim");

  // Start both at North Balcony doorway (y = 4.15, z = -13.2) and walk every segment physically!
  rAnak.send("debug_combat", { action: "teleport", x: 0.0, y: 4.15, z: -13.2 });
  rAyah.send("debug_combat", { action: "teleport", x: 0.0, y: 4.15, z: -12.6 });
  await sleep(120);

  const waypoints = [
    [0.0, -17.4],
    [-4.0, -17.6],
    [-4.0, -21.5],
    [1.4, -21.6],
    [1.4, -25.4],
  ];
  for (const [wx, wz] of waypoints) {
    await Promise.all([moveTowards(rAnak, wx, wz, 35), moveTowards(rAyah, wx, wz, 38)]);
  }

  // Verify 1 player alone on left plate is NOT enough ("Tidak ada yang bisa tamat sendirian")
  await moveTowards(rAnak, 2.2, -26.2, 20);
  await sleep(120);
  assert(rAyah.state.puzzle.bridgeSolved === false, "Satu pemain saja di pelat altar tidak boleh membuka kunci");

  // Now Ayah steps onto the left twin plate simultaneously!
  await moveTowards(rAyah, -2.2, -26.2, 25);
  await sleep(150);
  assert(rAyah.state.puzzle.bridgeSolved === true, "Teka-teki 3 (Jembatan Bayang + 2 Pelat Kembar) harus selesai berdua");
  console.log("  -> Teka-teki 3 (Jembatan Bayang Fisik & Panduan Obrolan Berdua) LULUS!");

  // 5. PUZZLE 5: Dual-World 3-Digit Keypad Lock (Light=4, Shadow=7, Crystal=2 -> "472")
  await moveTowards(rAyah, 0.0, -28.0, 20);
  rAyah.send("submit_code", { code: "111" }); // Wrong code: no HP penalty!
  await sleep(120);
  assert(rAyah.state.puzzle.keypadSolved === false, "Kode salah tidak boleh membuka segel");

  const fullCode = `${rAyah.state.puzzle.lightDigit}${shadowSecret.shadowDigit}${rAyah.state.puzzle.crystalDigit}`;
  rAyah.send("submit_code", { code: fullCode });
  await sleep(150);
  assert(rAyah.state.puzzle.keypadSolved === true, "Kode 3 angka gabungan Dua Dunia (472) harus membuka Segel Utama");
  console.log(`  -> Teka-teki 5 (Kunci 3 Angka Dua Dunia '${fullCode}') LULUS!`);

  await rAyah.leave();
  await rAnak.leave();
  console.log("[Test Tahap 3] SEMUA 5 TEKA-TEKI DUA DUNIA LULUS SEMPURNA!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
