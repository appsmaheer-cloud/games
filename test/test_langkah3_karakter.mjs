import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";
import { CORE_ROLES, APPEARANCES, getAppearancesForRole } from "../public/shared/EquipmentCatalog.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9251;

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERTION FAILED: " + msg);
}

async function run() {
  console.log("[Uji Langkah 3 — KARAKTER] Menguji 4 peran, 8 tampilan 3D, pendamping AI otomatis (1->4 pemain) & layar HP...");

  // 1. Verify catalog invariants: 4 core roles, >= 8 distinct appearances
  assert(CORE_ROLES.length === 4, `Harus ada 4 peran utama, dapat ${CORE_ROLES.length}`);
  const appCount = Object.keys(APPEARANCES).length;
  assert(appCount >= 8, `Harus ada minimal 8 tampilan, dapat ${appCount}`);
  for (const r of CORE_ROLES) {
    assert(getAppearancesForRole(r).length >= 2, `Peran ${r} harus punya minimal 2 tampilan`);
  }
  console.log(`  -> Katalog 4 Peran (${CORE_ROLES.join(", ")}) & ${appCount} Tampilan LULUS!`);

  // 2. Solo player joins -> verify 3 AI Companions auto-spawn so squad is always 4 heroes!
  const roomCode = "KARAKTER4P";
  const c1 = new Client("ws://127.0.0.1:2567");
  const rAyah = await c1.joinOrCreate("temple", {
    roomCode,
    role: "ayah",
    appearanceId: "ayah_panglima",
    name: "Ayah",
    enableBots: true,
  });
  const events = [];
  rAyah.onMessage("combat_event", (ev) => events.push(ev));
  rAyah.onMessage("puzzle_notice", () => {});
  rAyah.onMessage("chat_msg", () => {});

  await sleep(300);
  assert(rAyah.state.players.size === 4, `1 pemain solo harus dibantu 3 AI sehingga total 4 pahlawan, dapat ${rAyah.state.players.size}`);
  let botCount = 0;
  rAyah.state.players.forEach((p) => {
    if (p.isBot) botCount++;
  });
  assert(botCount === 3, `Harus ada 3 pendamping AI untuk peran kosong, dapat ${botCount}`);
  assert(rAyah.state.players.get(rAyah.sessionId).appearanceId === "ayah_panglima", "Tampilan ayah_panglima harus aktif");
  console.log("  -> 1 Pemain + 3 Pendamping AI Otomatis (total 4 peran lengkap) LULUS!");

  // 3. Join 2nd, 3rd, and 4th human players -> verify AI companions despawn cleanly as humans fill all 4 roles!
  const c2 = new Client("ws://127.0.0.1:2567");
  const c3 = new Client("ws://127.0.0.1:2567");
  const rIbu = await c2.joinOrCreate("temple", {
    roomCode,
    role: "ibu",
    appearanceId: "ibu_cendekia",
    name: "Ibu",
  });
  const rKakak = await c3.joinOrCreate("temple", {
    roomCode,
    role: "kakak",
    appearanceId: "kakak_pengintai",
    name: "Kakak",
  });
  for (const r of [rIbu, rKakak]) {
    r.onMessage("combat_event", () => {});
    r.onMessage("puzzle_notice", () => {});
    r.onMessage("chat_msg", () => {});
  }
  await sleep(250);
  // Test Ibu Healer skill [H] -> cast_heal!
  rIbu.send("cast_heal");
  await sleep(250);
  assert(events.some((e) => e.type === "heal_wave"), "Ibu (Tabib) harus bisa mengeluarkan jurus Lingkaran Penyembuh (heal_wave)");
  console.log("  -> Jurus Tabib Ibu (heal_wave) LULUS!");

  // 4. Launch Mobile Chrome for Visual Verification:
  //    Shot 1: 4-Role + 8-Appearance 3D Character Select Stage on Desktop/Landscape
  //    Shot 2: 4 Human Players (0 AI Bots!) with alternate appearances on Mobile Landscape (844x390)!
  const userDataDir = "d:\\Mabar\\adventure-ayah-anak\\screenshots\\.chrome_tmp_l3";
  fs.mkdirSync(userDataDir, { recursive: true });
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      `--remote-debugging-port=${DEBUG_PORT}`,
      `--user-data-dir=${userDataDir}`,
      "--disable-gpu-sandbox",
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--window-size=1280,720",
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  try {
    let target = null;
    for (let i = 0; i < 35; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
        const list = await res.json();
        target = list.find((t) => t.type === "page");
        if (target) break;
      } catch {}
      await sleep(200);
    }
    if (!target) throw new Error("Chrome CDP target not found");

    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve);
      ws.addEventListener("error", reject);
    });

    let msgId = 0;
    const pending = new Map();
    const browserErrors = [];
    ws.addEventListener("message", (ev) => {
      const data = JSON.parse(ev.data);
      if (data.id && pending.has(data.id)) {
        const { resolve, reject } = pending.get(data.id);
        pending.delete(data.id);
        if (data.error) reject(new Error(data.error.message));
        else resolve(data.result);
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
    await send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 720,
      deviceScaleFactor: 1,
      mobile: false,
    });

    // Shot 1: 3D Character Select Stage showing 4 Roles & switching to alternate appearance!
    await send("Page.navigate", { url: "http://127.0.0.1:2567/?charselect=1&quality=low" });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", {
        expression: "Boolean(window.__CHARSELECT_READY__)",
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(300);
    }
    // Click alternate appearance for Ayah (ayah_panglima -> Barbarian.glb!) & select Ibu to show appearance picker
    await send("Runtime.evaluate", {
      expression: `
        document.querySelector(".cs-app-btn[data-appearance='ayah_panglima']")?.click();
        document.querySelector(".cs-hero-btn[data-role='ibu']")?.click();
      `,
    });
    await sleep(1400);
    const shot1 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\langkah3_pilih_4peran_8tampilan.png",
      Buffer.from(shot1.data, "base64")
    );
    console.log("  -> Saved screenshots/langkah3_pilih_4peran_8tampilan.png");

    // Shot 2: 4th Human Player (Anak with anak_pengelana) joins on Mobile Landscape (844x390)!
    await send("Emulation.setDeviceMetricsOverride", {
      width: 844,
      height: 390,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await send("Emulation.setTouchEmulationEnabled", { enabled: true });

    await send("Page.navigate", {
      url: `http://127.0.0.1:2567/?autojoin=${roomCode}&role=anak&appearance=anak_pengelana&name=Anak`,
    });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", {
        expression: "Boolean(window.__GAME_READY__)",
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(300);
    }

    await sleep(400);
    let botsAfter4Humans = 0;
    rAyah.state.players.forEach((p) => {
      if (p.isBot) botsAfter4Humans++;
    });
    assert(rAyah.state.players.size === 4 && botsAfter4Humans === 0, `4 pemain manusia harus menggantikan semua AI (size=${rAyah.state.players.size}, bots=${botsAfter4Humans})`);
    console.log("  -> 4 Pemain Manusia Penuh (0 AI tersisa) LULUS!");

    rAyah.send("debug_combat", { action: "clear_enemies" });
    rAyah.send("debug_combat", { action: "teleport", x: -3.0, y: 0.15, z: 20.5 });
    rIbu.send("debug_combat", { action: "teleport", x: -1.0, y: 0.15, z: 20.9 });
    rKakak.send("debug_combat", { action: "teleport", x: 3.0, y: 0.15, z: 20.5 });
    await send("Runtime.evaluate", {
      expression: `
        window.__ROOM__.send("debug_combat", { action: "teleport", x: 1.0, y: 0.15, z: 20.9 });
        window.__SET_CAMERA__(0.25, 0.36, 7.6);
      `,
    });
    await sleep(1400);

    const shot2 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\langkah3_4pemain_hp.png",
      Buffer.from(shot2.data, "base64")
    );
    console.log("  -> Saved screenshots/langkah3_4pemain_hp.png");

    assert(browserErrors.length === 0, `Tidak boleh ada browser console error: ${browserErrors.join("; ")}`);
    ws.close();
  } finally {
    chrome.kill();
    await rAyah.leave();
    await rIbu.leave();
    await rKakak.leave();
    await sleep(400);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }

  console.log("[Uji Langkah 3 — KARAKTER] SEMUA PENGUJIAN LULUS SEMPURNA!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
