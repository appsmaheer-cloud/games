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
  console.log("[Test Tahap 4] Menguji Daftar/Login Email, Soal Co-op Segel Bos, Admin (admin/admin@123) & Simpan Progres...");

  // 1. Register & Login via Email
  const stamp = Date.now().toString(36);
  const email1 = `ayah_${stamp}@keluarga.id`;
  const email2 = `anak_${stamp}@keluarga.id`;

  const reg1 = await apiJson("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email: email1, password: "keluarga123", name: "Ayah Budi", preferredRole: "ayah" }),
  });
  const reg2 = await apiJson("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email: email2, password: "keluarga123", name: "Raka", preferredRole: "anak" }),
  });
  assert(reg1.data.ok && reg1.data.token && reg2.data.ok, "Registrasi email harus berhasil");

  const login1 = await apiJson("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: email1, password: "keluarga123" }),
  });
  assert(login1.data.ok && login1.data.user.email === email1, "Login email harus berhasil");
  console.log("  -> Daftar & Login via Email LULUS!");

  // 2. Admin Auth (admin / admin@123) & Question CRUD
  const badAdm = await apiJson("/api/admin/login", {
    method: "POST",
    body: JSON.stringify({ username: "admin", password: "salahpassword" }),
  });
  assert(!badAdm.data.ok, "Password admin salah harus ditolak");

  const adm = await apiJson("/api/admin/login", {
    method: "POST",
    body: JSON.stringify({ username: "admin", password: "admin@123" }),
  });
  assert(adm.data.ok && adm.data.token, "Login Admin (admin / admin@123) harus berhasil");
  const admHeaders = { Authorization: `Bearer ${adm.data.token}` };

  const addedQ = await apiJson("/api/admin/questions", {
    method: "POST",
    headers: admHeaders,
    body: JSON.stringify({
      subject: "Sains Kuil",
      question: "Planet terdekat dari Matahari di Tata Surya adalah?",
      options: ["Merkurius", "Venus", "Mars", "Jupiter"],
      correctIndex: 0,
      explanation: "Merkurius adalah planet paling dekat dengan Matahari!",
    }),
  });
  assert(addedQ.data.ok && addedQ.data.question.id, "Admin harus bisa menambah/mengubah soal");
  console.log("  -> Login Admin (admin / admin@123) & Ubah Soal LULUS!");

  // 3. Connect 2 Authenticated Players to Persistent Room & Test Co-op Quiz Seal
  const saveRoomCode = ("SV" + stamp).toUpperCase().slice(0, 10);
  const c1 = new Client(WS_BASE);
  const c2 = new Client(WS_BASE);
  const r1 = await c1.joinOrCreate("temple", {
    roomCode: saveRoomCode,
    role: "ayah",
    name: "Ayah Budi",
    authToken: reg1.data.token,
  });
  const r2 = await c2.joinOrCreate("temple", {
    roomCode: saveRoomCode,
    role: "anak",
    name: "Raka",
    authToken: reg2.data.token,
  });

  let quiz1 = null;
  let quiz2 = null;
  const feedbacks = [];
  for (const r of [r1, r2]) {
    r.onMessage("combat_event", () => {});
    r.onMessage("puzzle_notice", () => {});
    r.onMessage("room_closed_by_admin", () => {});
  }
  r1.onMessage("seal_quiz_state", (q) => (quiz1 = q));
  r2.onMessage("seal_quiz_state", (q) => (quiz2 = q));
  r1.onMessage("seal_quiz_feedback", (fb) => feedbacks.push(fb));

  r1.send("debug_combat", { action: "clear_enemies" });
  r1.send("debug_combat", { action: "open_courtyard" });
  // Fast-unlock keypadSolved via real gameplay flow at North Sanctuary
  r1.send("debug_combat", { action: "teleport", x: -2.4, y: 4.15, z: -26.4 });
  r2.send("debug_combat", { action: "teleport", x: 2.4, y: 4.15, z: -26.4 });
  await sleep(200);
  assert(r1.state.puzzle.bridgeSolved === true, "Pelat kembar harus aktif");

  r1.send("debug_combat", { action: "clear_enemies" });
  r1.send("debug_combat", { action: "teleport", x: 0, y: 4.15, z: -36.2 });
  r2.send("debug_combat", { action: "teleport", x: 1, y: 4.15, z: -36.2 });
  await sleep(150);
  r1.send("submit_code", { code: "472" });
  await sleep(200);
  assert(r1.state.puzzle.keypadSolved === true, "Kunci 3 angka harus terbuka");

  // Trigger Seal 1 Quiz
  r1.send("open_seal_quiz");
  await sleep(250);
  assert(quiz1 && quiz2, "Kedua pemain harus menerima status Segel Soal");
  const readerRoom = quiz1.role === "reader" ? r1 : r2;
  const answererRoom = quiz1.role === "answerer" ? r1 : r2;
  const readerQuiz = quiz1.role === "reader" ? quiz1 : quiz2;
  const answererQuiz = quiz1.role === "answerer" ? quiz1 : quiz2;
  assert(readerQuiz.question && !readerQuiz.options, "Pembaca hanya melihat teks pertanyaan");
  assert(answererQuiz.options && !answererQuiz.question, "Penjawab hanya melihat pilihan jawaban");

  // Find correct answer from Admin dashboard bank
  let dash = await apiJson("/api/admin/dashboard", { headers: admHeaders });
  const bank = dash.data.questions;
  const matchQ1 = bank.find((q) => q.question === readerQuiz.question);
  assert(matchQ1, "Soal aktif harus berasal dari bank soal server");

  // Submit WRONG answer first -> verify ZERO HP penalty & wrongCount recorded!
  const hpBefore = r1.state.players.get(answererRoom.sessionId).hp;
  const wrongIdx = (matchQ1.correctIndex + 1) % matchQ1.options.length;
  answererRoom.send("answer_seal_quiz", { choiceIndex: wrongIdx });
  await sleep(200);
  const hpAfter = r1.state.players.get(answererRoom.sessionId).hp;
  assert(hpAfter === hpBefore, "Jawaban salah TIDAK BOLEH mengurangi HP (tanpa hukuman)");
  assert(feedbacks.some((f) => f.correct === false), "Harus ada umpan balik ramah saat salah");

  // Submit CORRECT answer for Seal 1 -> verify short explanation!
  quiz1 = null;
  quiz2 = null;
  answererRoom.send("answer_seal_quiz", { choiceIndex: matchQ1.correctIndex });
  await sleep(250);
  assert(
    feedbacks.some((f) => f.correct === true && f.explanation && f.explanation.length > 10),
    "Jawaban benar harus memberi penjelasan singkat"
  );
  assert(r1.state.puzzle.sealSolvedCount === 1, "Segel 1/2 harus tercatat terbuka");

  // Open & solve Seal 2 -> unlocks Boss Door!
  r1.send("open_seal_quiz");
  await sleep(250);
  const rQuiz2 = quiz1?.role === "reader" ? quiz1 : quiz2;
  const ansRoom2 = quiz1?.role === "answerer" ? r1 : r2;
  const matchQ2 = bank.find((q) => q.question === rQuiz2.question);
  ansRoom2.send("answer_seal_quiz", { choiceIndex: matchQ2.correctIndex });
  await sleep(250);
  assert(r1.state.puzzle.bossDoorOpen === true, "Pintu Bos harus terbuka setelah 2 soal benar");
  console.log("  -> Segel Soal Co-op (1 Membaca, 1 Menjawab, Salah Tanpa Hukuman, Benar + Penjelasan) LULUS!");

  // 4. Verify Admin Dashboard sees active room + wrong-question stats, and can CLOSE room!
  dash = await apiJson("/api/admin/dashboard", { headers: admHeaders });
  const liveRoomEntry = dash.data.rooms.find((rm) => rm.roomCode === saveRoomCode);
  assert(liveRoomEntry, "Admin harus melihat room aktif");
  assert(dash.data.wrongLeaderboard[0].wrongCount >= 1, "Admin harus melihat statistik soal yang sering salah");

  const closeRes = await apiJson(`/api/admin/rooms/${liveRoomEntry.roomId}/close`, {
    method: "POST",
    headers: admHeaders,
  });
  assert(closeRes.data.ok, "Admin harus bisa menutup room aktif");
  await sleep(300);
  console.log("  -> Admin Lihat/Tutup Room & Statistik Soal Sering Salah LULUS!");

  // 5. Re-open same roomCode & verify Saved Campaign Progress + Account XP/Level persisted!
  const meAfter = await apiJson("/api/auth/me", {
    headers: { Authorization: `Bearer ${reg1.data.token}` },
  });
  assert(meAfter.data.user.xp >= 100 && meAfter.data.user.highestChapter >= 6, "XP & Bab akun email harus tersimpan");

  const cResume = new Client(WS_BASE);
  const rResume = await cResume.joinOrCreate("temple", {
    roomCode: saveRoomCode,
    role: "ayah",
    authToken: reg1.data.token,
  });
  rResume.onMessage("combat_event", () => {});
  await sleep(250);
  assert(
    rResume.state.puzzle.bossDoorOpen === true && rResume.state.puzzle.chapter === 6,
    "Progres room (Bab 6 & Pintu Bos Terbuka) harus pulih otomatis dari penyimpanan!"
  );
  await rResume.leave();
  console.log("  -> Simpan & Pulihkan Progres Akun + Room LULUS!");

  console.log("[Test Tahap 4] SEMUA PENGUJIAN TAHAP 4 LULUS SEMPURNA!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
