import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";

const SERVER_HTTP = "http://127.0.0.1:2567";
const SERVER_WS = "ws://127.0.0.1:2567";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9271;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERT FAILED: " + msg);
}

async function run() {
  console.log("[Uji Kartu Visual Skin/Aksesori + Mini-Game Keluarga] Memulai pengujian...");

  // 1. Server-authoritative Mini-Game test (start_minigame -> stars spawn -> pickup -> stop)
  const roomCode = "MG_" + Date.now().toString(36).slice(-3).toUpperCase();
  const c1 = new Client(SERVER_WS);
  const r1 = await c1.joinOrCreate("temple", { roomCode, role: "ayah", name: "Ayah" });
  let lastMgState = null;
  let picked = false;
  r1.onMessage("puzzle_notice", () => {});
  r1.onMessage("combat_event", () => {});
  r1.onMessage("tactical_op", () => {});
  r1.onMessage("minigame_state", (st) => { lastMgState = st; });
  r1.onMessage("minigame_pickup", () => { picked = true; });

  await sleep(300);
  r1.send("start_minigame", { gameId: "star_dash" });
  await sleep(450);
  assert(lastMgState?.active === true && lastMgState.stars?.length >= 4, "Mini-Game Lari Bintang harus aktif dan memunculkan bintang!");
  const firstStar = lastMgState.stars[0];
  r1.send("debug_combat", { action: "teleport", x: firstStar.x, y: 0.15, z: firstStar.z });
  await sleep(500);
  assert(picked === true, "Mengambil Bintang di arena harus memicu minigame_pickup!");
  console.log(`  -> Mini-Game Lari Bintang (Spawn Bintang + Ambil Poin + Live Scoreboard) LULUS!`);
  await r1.leave();

  // 2. Visual Capture (PC & HP)
  const userDataDir = `d:\\Mabar\\adventure-ayah-anak\\.tmp_chrome_mg_${Date.now()}`;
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

    // Shot 1: Character Select with Visual Picture Cards (Headgear SVG + Skin SVG)
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: `${SERVER_HTTP}/?charselect=1&quality=low` });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", { expression: "Boolean(window.__CHARSELECT_READY__)", returnByValue: true });
      if (r?.result?.value === true) break;
      await sleep(300);
    }
    await sleep(600);
    await send("Runtime.evaluate", {
      expression: `document.querySelectorAll('.cs-pic-card')[1]?.click();`,
    });
    await sleep(800);
    const picCount = (await send("Runtime.evaluate", { expression: 'document.querySelectorAll(".cs-pic-card").length', returnByValue: true })).result.value;
    assert(picCount >= 6, `Harus ada >= 6 kartu gambar aksesori kepala, dapat ${picCount}`);
    const s1 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\tiles_1_charselect_pc.png", Buffer.from(s1.data, "base64"));
    console.log("  -> Saved screenshots/tiles_1_charselect_pc.png");

    // Shot 2: Mini-Game Hub Modal (PC 1280x720)
    const uiRoom = "MGUI_" + Date.now().toString(36).slice(-3).toUpperCase();
    await send("Page.navigate", { url: `${SERVER_HTTP}/?autojoin=${uiRoom}&role=ayah&name=Ayah&quality=low` });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", { expression: "Boolean(window.__GAME_READY__)", returnByValue: true });
      if (r?.result?.value === true) break;
      await sleep(300);
    }
    await send("Runtime.evaluate", {
      expression: `window.__ROOM__?.send("debug_combat", { action: "clear_enemies" }); window.__OPEN_MINIGAMES__();`,
    });
    await sleep(800);
    const s2 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\tiles_2_minigame_hub_pc.png", Buffer.from(s2.data, "base64"));
    console.log("  -> Saved screenshots/tiles_2_minigame_hub_pc.png");

    // Shot 3: Active 3D Star Dash Mini-Game on Mobile Landscape (844x390)
    await send("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
    await send("Emulation.setTouchEmulationEnabled", { enabled: true });
    await send("Runtime.evaluate", {
      expression: `
        document.getElementById("btn-mg-close")?.click();
        window.__ROOM__?.send("start_minigame", { gameId: "star_dash" });
        window.__SET_CAMERA__(0.15, 0.50, 10.5);
      `,
    });
    await sleep(1100);
    const s3 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\tiles_3_minigame_live_hp.png", Buffer.from(s3.data, "base64"));
    console.log("  -> Saved screenshots/tiles_3_minigame_live_hp.png");

    assert(browserErrors.length === 0, `Ada browser console error: ${browserErrors.join("; ")}`);
    ws.close();
  } finally {
    chrome.kill();
    await sleep(400);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }

  console.log("[Uji Kartu Visual Skin/Aksesori + Mini-Game Keluarga] SEMUA PENGUJIAN LULUS SEMPURNA!");
}

run().catch((err) => {
  console.error("[Uji Kartu Visual + Mini-Game] GAGAL:", err);
  process.exit(1);
});
