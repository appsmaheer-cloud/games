import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const SERVER_HTTP = "http://127.0.0.1:2567";
const SERVER_WS = "ws://127.0.0.1:2567";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9256;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERT FAILED: " + msg);
}

async function api(pathname, method = "GET", body = null, token = "") {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const res = await fetch(`${SERVER_HTTP}${pathname}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function run() {
  console.log("[Uji Langkah 6 — SIMPAN] Menguji Kode Keluarga + PIN ter-hash, 3 Slot, Prasasti Cahaya, Pilih Bab & Backup...");

  const famCode = "KEL" + Date.now().toString(36).slice(-5).toUpperCase();
  const pin = "4829";

  // 1. Register Family (NO EMAIL!) & Verify PIN Hashing
  const reg = await api("/api/family/register", "POST", {
    familyCode: famCode,
    pin,
    familyName: "Keluarga Harmoni",
  });
  assert(reg.status === 200 && reg.data.ok && reg.data.token, `Register keluarga gagal: ${JSON.stringify(reg.data)}`);

  // Verify wrong PIN rejected, correct PIN accepted
  const badLogin = await api("/api/family/login", "POST", { familyCode: famCode, pin: "0000" });
  assert(!badLogin.data.ok, "PIN salah harus ditolak!");
  const goodLogin = await api("/api/family/login", "POST", { familyCode: famCode, pin });
  assert(goodLogin.data.ok && goodLogin.data.token, "Login PIN benar harus berhasil!");
  const familyToken = goodLogin.data.token;

  // Verify PIN is hashed on disk (never plain text!)
  const dbRaw = fs.readFileSync(path.resolve("data", "game_db.json"), "utf8");
  assert(!dbRaw.includes(`"${pin}"`), "PIN TIDAK BOLEH tersimpan dalam bentuk teks biasa!");
  console.log(`  -> Kode Keluarga (${famCode}) + PIN ter-hash scrypt (tanpa email) LULUS!`);

  // 2. 4-Player Session on Slot 1: Gain XP, Unlock Skill, Upgrade Weapon, Save at Prasasti Cahaya
  const roomCode1 = "SIMPAN1_" + Date.now().toString(36).slice(-3).toUpperCase();
  const c1 = new Client(SERVER_WS);
  const c2 = new Client(SERVER_WS);
  const c3 = new Client(SERVER_WS);
  const c4 = new Client(SERVER_WS);
  const rAyah = await c1.joinOrCreate("temple", { roomCode: roomCode1, role: "ayah", name: "Ayah", familyToken, slotId: 1 });
  const rIbu = await c2.joinOrCreate("temple", { roomCode: roomCode1, role: "ibu", name: "Ibu", familyToken, slotId: 1 });
  const rAnak = await c3.joinOrCreate("temple", { roomCode: roomCode1, role: "anak", name: "Anak", familyToken, slotId: 1 });
  const rKakak = await c4.joinOrCreate("temple", { roomCode: roomCode1, role: "kakak", name: "Kakak", familyToken, slotId: 1 });
  const rooms1 = [rAyah, rIbu, rAnak, rKakak];
  let shrineMsg = null;
  for (const rm of rooms1) {
    rm.onMessage("puzzle_notice", () => {});
    rm.onMessage("combat_event", () => {});
    rm.onMessage("collection_event", () => {});
    rm.onMessage("chat_msg", () => {});
    rm.onMessage("shrine_saved", (d) => { shrineMsg = d; });
  }
  await sleep(400);
  assert(rAyah.state.players.size === 4, "Harus ada 4 pemain serentak");

  rIbu.send("cast_heal");
  await sleep(350);
  rAyah.send("unlock_skill", { skillId: "ayah_kokoh" });
  await sleep(300);
  rAyah.send("upgrade_weapon", { weaponId: rAyah.state.players.get(rAyah.sessionId).weaponId });
  await sleep(300);
  rAyah.send("save_shrine");
  await sleep(400);
  assert(Boolean(shrineMsg && shrineMsg.slotId === 1), "Prasasti Cahaya harus mengirim konfirmasi simpan Slot 1");

  const savedXp = rAyah.state.familyXp;
  const savedShards = rAyah.state.lightShards;
  for (const rm of rooms1) await rm.leave();
  await sleep(350);

  // 3. Rejoin Slot 1 in a fresh room -> ALL collections & upgrades must be restored!
  const roomCode1b = "SIMPAN1B_" + Date.now().toString(36).slice(-3).toUpperCase();
  const rReload = await c1.joinOrCreate("temple", { roomCode: roomCode1b, role: "ayah", name: "Ayah", familyToken, slotId: 1 });
  rReload.onMessage("puzzle_notice", () => {});
  rReload.onMessage("combat_event", () => {});
  rReload.onMessage("collection_event", () => {});
  rReload.onMessage("shrine_saved", () => {});
  await sleep(450);
  const pReload = rReload.state.players.get(rReload.sessionId);
  const skillsReload = JSON.parse(pReload.unlockedSkillsJson || "[]");
  const cosReload = JSON.parse(rReload.state.unlockedCosmeticsJson || "[]");
  assert(rReload.state.familyXp === savedXp, `XP harus pulih (${savedXp}), dapat ${rReload.state.familyXp}`);
  assert(rReload.state.lightShards === savedShards, `Serpihan harus pulih (${savedShards}), dapat ${rReload.state.lightShards}`);
  assert(skillsReload.includes("ayah_kokoh"), "Jurus ayah_kokoh harus ikut tersimpan di Slot 1");
  assert(pReload.weaponUpgrade === 1, "Upgrade Senjata +1 harus ikut tersimpan di Slot 1");
  assert(cosReload.includes("aura_kasih"), "Kosmetik aura_kasih harus ikut tersimpan di Slot 1");
  await rReload.leave();
  console.log("  -> Prasasti Cahaya + Simpan Otomatis + Pulihkan Seluruh Koleksi Slot 1 LULUS!");

  // 4. 3 Slots & Pilih Bab (Slot 2 at Bab 3) + Backup & Restore
  const slot2Res = await api("/api/family/slot/new", "POST", { slotId: 2, chapter: 3 }, familyToken);
  assert(slot2Res.data.ok && slot2Res.data.slot.chapter === 3, "Slot 2 Pilih Bab 3 gagal dibuat");

  const roomCode2 = "SIMPAN2_" + Date.now().toString(36).slice(-3).toUpperCase();
  const rSlot2 = await c2.joinOrCreate("temple", { roomCode: roomCode2, role: "ibu", name: "Ibu", familyToken, slotId: 2 });
  rSlot2.onMessage("puzzle_notice", () => {});
  rSlot2.onMessage("combat_event", () => {});
  await sleep(400);
  assert(rSlot2.state.puzzle.chapter === 3 && rSlot2.state.puzzle.courtyardGateOpen && rSlot2.state.puzzle.mirrorSolved, "Slot 2 harus langsung terbuka di Bab 3!");
  await rSlot2.leave();

  // Export Backup JSON, verify backup file on disk, overwrite Slot 1, then Restore Backup!
  const bkRes = await api("/api/family/backup", "GET", null, familyToken);
  assert(bkRes.data.ok && bkRes.data.backup?.family?.slots?.["1"]?.familyXp === savedXp, "Export Backup gagal");
  const bkFile = path.resolve("data", "backups", `${famCode}_latest.json`);
  assert(fs.existsSync(bkFile), "File backup otomatis di data/backups/ harus ada");

  await api("/api/family/slot/new", "POST", { slotId: 1, chapter: 1 }, familyToken);
  const afterReset = await api("/api/family/me", "GET", null, familyToken);
  assert(afterReset.data.family.slots["1"].familyXp === 0, "Slot 1 harus ter-reset ke 0 XP");

  const restoreRes = await api("/api/family/backup/restore", "POST", { backup: bkRes.data.backup }, familyToken);
  assert(restoreRes.data.ok && restoreRes.data.family.slots["1"].familyXp === savedXp, "Restore Backup harus mengembalikan Slot 1!");
  console.log("  -> 3 Slot Simpanan (Lanjutkan/Baru/Pilih Bab 3) + Backup & Restore JSON LULUS!");

  // 5. Visual Screenshots via Chrome CDP:
  // Shot 1 (PC 1280x720): Character Select with 3 Save Slots + Pilih Bab + Backup
  // Shot 2 (Mobile 844x390): In-Game Prasasti Cahaya 3D Save Shrine + Saved Confirmation Banner
  const userDataDir = `d:\\Mabar\\adventure-ayah-anak\\.tmp_chrome_l6_${Date.now()}`;
  const chrome = spawn(CHROME, [
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${userDataDir}`,
    "--headless=new",
    "--no-first-run",
    "--no-default-browser-check",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--window-size=1280,720",
    "about:blank",
  ]);

  try {
    let wsUrl = "";
    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
        const pages = await res.json();
        const target = pages.find((p) => p.type === "page");
        if (target?.webSocketDebuggerUrl) {
          wsUrl = target.webSocketDebuggerUrl;
          break;
        }
      } catch {}
      await sleep(250);
    }
    assert(Boolean(wsUrl), "Chrome CDP gagal terhubung");

    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => {
      ws.addEventListener("open", res, { once: true });
      ws.addEventListener("error", rej, { once: true });
    });

    let msgId = 0;
    const pending = new Map();
    const browserErrors = [];
    ws.addEventListener("message", (ev) => {
      const data = JSON.parse(ev.data);
      if (data.id && pending.has(data.id)) {
        const p = pending.get(data.id);
        pending.delete(data.id);
        if (data.error) p.reject(new Error(data.error.message));
        else p.resolve(data.result);
      } else if (data.method === "Runtime.consoleAPICalled" && data.params.type === "error") {
        const txt = (data.params.args || []).map((a) => a.value ?? a.description).join(" ");
        browserErrors.push(txt);
        console.log("[Browser error]", txt);
      }
    });

    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = ++msgId;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });

    await send("Page.enable");
    await send("Runtime.enable");

    // Shot 1: PC 1280x720 with Family Token logged in -> shows 3 Save Slots + Pilih Bab + Baru + Backup
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: `${SERVER_HTTP}/` });
    await sleep(1200);
    await send("Runtime.evaluate", {
      expression: `localStorage.setItem("lbw_family_token", ${JSON.stringify(familyToken)}); location.reload();`,
    });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", {
        expression: '!document.getElementById("charselect-screen").classList.contains("hidden")',
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(300);
    }
    await sleep(1600);
    const shotPc = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\langkah6_simpan_slot_pc.png",
      Buffer.from(shotPc.data, "base64")
    );
    console.log("  -> Saved screenshots/langkah6_simpan_slot_pc.png");

    // Shot 2: Mobile Landscape 844x390 -> In-Game Prasasti Cahaya 3D Shrine + Save Banner
    await send("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
    await send("Page.navigate", {
      url: `${SERVER_HTTP}/?autojoin=PRASASTI4P&role=ibu&name=Ibu&quality=low`,
    });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", {
        expression: "Boolean(window.__GAME_READY__)",
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(300);
    }
    await send("Runtime.evaluate", {
      expression: `
        window.__ROOM__?.send("save_shrine");
        window.__SET_CAMERA__(-0.45, 0.36, 7.6);
      `,
    });
    await sleep(1400);
    const shotHp = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\langkah6_prasasti_cahaya_hp.png",
      Buffer.from(shotHp.data, "base64")
    );
    console.log("  -> Saved screenshots/langkah6_prasasti_cahaya_hp.png");

    assert(browserErrors.length === 0, `Ada browser console error: ${browserErrors.join("; ")}`);
    ws.close();
  } finally {
    chrome.kill();
    await sleep(400);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }

  console.log("[Uji Langkah 6 — SIMPAN] SEMUA PENGUJIAN LULUS SEMPURNA!");
}

run().catch((err) => {
  console.error("[Uji Langkah 6 — SIMPAN] GAGAL:", err);
  process.exit(1);
});
