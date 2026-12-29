import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";

const SERVER_HTTP = "http://127.0.0.1:2567";
const SERVER_WS = "ws://127.0.0.1:2567";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9264;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERT FAILED: " + msg);
}

async function run() {
  console.log("[Uji Digimon PS1 + Saga 5 Dunia + Musik Tenang] Memulai verifikasi penuh...");

  // 1. Verify SoundEngine.js is soothing (zero sawtooth / zero pitch vibrato LFO!)
  const soundSrc = fs.readFileSync("d:\\Mabar\\adventure-ayah-anak\\public\\audio\\SoundEngine.js", "utf8");
  assert(!soundSrc.includes('"sawtooth"'), "SoundEngine tidak boleh memakai oscillator sawtooth yang membuat pusing!");
  assert(!soundSrc.includes("lfo.frequency"), "SoundEngine tidak boleh memakai vibrato LFO yang membuat pusing!");
  assert(soundSrc.includes("stepMs: 1650"), "Tempo musik eksplorasi harus tenang (>= 1650ms per frasa)");
  console.log("  -> Audit Musik Akustik Tenang (0 sawtooth, 0 vibrato, jeda napas tenang) LULUS!");

  // 2. Server-Authoritative Digimon PS1 Tactical Command Test
  const roomCode = "DIGI_" + Date.now().toString(36).slice(-4).toUpperCase();
  const client = new Client(SERVER_WS);
  const room = await client.joinOrCreate("temple", { roomCode, role: "ayah", name: "Ayah", fresh: true });
  const events = [];
  let lastOp = 70;
  room.onMessage("puzzle_notice", () => {});
  room.onMessage("combat_event", () => {});
  room.onMessage("collection_event", () => {});
  room.onMessage("tactical_op", (d) => { lastOp = d.op; });
  room.onMessage("tactical_event", (ev) => events.push(ev));

  await sleep(450);
  // Ensure enemies exist in courtyard
  assert(room.state.enemies.size >= 1, "Harus ada musuh aktif di halaman untuk uji tarung RPG");
  const firstEnemyId = Array.from(room.state.enemies.keys())[0];
  const firstEnemy = room.state.enemies.get(firstEnemyId);
  const hpBefore = firstEnemy.hp;

  // Move Ayah right in front of the target enemy (still 100% controllable!)
  room.send("debug_combat", { action: "teleport", x: firstEnemy.x, y: 0.15, z: firstEnemy.z + 2.1 });
  await sleep(220);

  // Command [3] Guard (+18 OP)
  room.send("tactical_command", { command: "guard", targetId: firstEnemyId });
  await sleep(520);
  assert(events.some((e) => e.type === "guard_stance"), "Komando [3] Bertahan harus memicu guard_stance");

  // Command [2] Role Technique ("Tebasan Surya Agung")
  room.send("tactical_command", { command: "skill", targetId: firstEnemyId });
  await sleep(620);
  assert(events.some((e) => e.type === "skill_cast" && e.skillName === "Tebasan Surya Agung"), "Komando [2] Jurus Peran harus memicu Tebasan Surya Agung");
  const enemyAfterSkill = room.state.enemies.get(firstEnemyId);
  assert(!enemyAfterSkill || enemyAfterSkill.hp < hpBefore, "HP musuh harus berkurang setelah Tebasan Surya Agung");

  // Command [R] ★ FINISH! Jurus Pamungkas
  room.send("tactical_command", { command: "finish", targetId: firstEnemyId });
  await sleep(400);
  assert(events.some((e) => e.type === "finish_cast"), "Komando [R] ★ FINISH! harus memicu finish_cast");
  console.log(`  -> Mode Tarung RPG Taktis ala Digimon PS1 (OP: ${lastOp}, Guard + Tebasan Surya + ★ FINISH!) LULUS!`);
  await room.leave();

  // 3. Visual Verification via Chrome CDP (3 Screenshots: Saga 5-World Map + Digimon Arena PC & HP!)
  const userDataDir = `d:\\Mabar\\adventure-ayah-anak\\.tmp_chrome_digi_${Date.now()}`;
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

    const uiRoom = "SAGA_" + Date.now().toString(36).slice(-3).toUpperCase();
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: `${SERVER_HTTP}/?autojoin=${uiRoom}&role=ayah&name=Ayah&quality=low` });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", { expression: "Boolean(window.__GAME_READY__)", returnByValue: true });
      if (r?.result?.value === true) break;
      await sleep(300);
    }

    // Shot 1: High-Contrast 5-World Saga Map (PC 1280x720)
    await send("Runtime.evaluate", {
      expression: 'document.getElementById("btn-map")?.click();',
    });
    await sleep(900);
    const tabCount = (await send("Runtime.evaluate", { expression: 'document.querySelectorAll(".saga-world-tab").length', returnByValue: true })).result.value;
    assert(tabCount === 5, `Peta Saga harus menampilkan 5 Dunia, dapat ${tabCount}`);
    const s1 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\saga_1_worldmap_pc.png", Buffer.from(s1.data, "base64"));
    console.log("  -> Saved screenshots/saga_1_worldmap_pc.png");

    // Shot 2: Open 6-Track Music Picker + Digimon PS1 Controllable Tactical Arena (PC 1280x720)
    await send("Runtime.evaluate", {
      expression: `
        document.getElementById("btn-wm-close")?.click();
        window.__ROOM__.send("start_gauntlet", { wave: 1, zone: "courtyard" });
        const eId = Array.from(window.__ROOM__.state.enemies.keys())[0];
        const en = window.__ROOM__.state.enemies.get(eId);
        if (en) {
          window.__ROOM__.send("debug_combat", { action: "teleport", x: en.x - 0.6, y: 0.15, z: en.z + 2.8 });
          window.__ROOM__.send("tactical_command", { command: "potion" });
          window.__ROOM__.send("tactical_command", { command: "skill", targetId: eId });
        }
        document.getElementById("btn-bgm-quick")?.click();
        window.__SET_CAMERA__(0.25, 0.44, 8.6);
      `,
    });
    await sleep(1000);
    const mpCount = (await send("Runtime.evaluate", { expression: 'document.querySelectorAll(".mp-item").length', returnByValue: true })).result.value;
    assert(mpCount === 6, `Pemilih musik harus punya 6 pilihan, dapat ${mpCount}`);
    const s2 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\saga_2_digimon_arena_pc.png", Buffer.from(s2.data, "base64"));
    console.log("  -> Saved screenshots/saga_2_digimon_arena_pc.png (6 Pilihan Musik + Arena RPG PC)");

    // Shot 3: Digimon PS1 Controllable Tactical Arena + Larger Translucent Mobile Controls (844x390)
    await send("Runtime.evaluate", { expression: 'document.getElementById("music-picker-popover")?.classList.add("hidden");' });
    await send("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
    await send("Emulation.setTouchEmulationEnabled", { enabled: true });
    await sleep(900);
    const s3 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\saga_3_digimon_arena_hp.png", Buffer.from(s3.data, "base64"));
    console.log("  -> Saved screenshots/saga_3_digimon_arena_hp.png");

    assert(browserErrors.length === 0, `Ada browser console error: ${browserErrors.join("; ")}`);
    ws.close();
  } finally {
    chrome.kill();
    await sleep(400);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }

  console.log("[Uji Digimon PS1 + Saga 5 Dunia + Musik Tenang] SEMUA PENGUJIAN LULUS SEMPURNA!");
}

run().catch((err) => {
  console.error("[Uji Digimon PS1 + Saga 5 Dunia] GAGAL:", err);
  process.exit(1);
});
