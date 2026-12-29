import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";

const SERVER_HTTP = "http://127.0.0.1:2567";
const SERVER_WS = "ws://127.0.0.1:2567";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9261;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERT FAILED: " + msg);
}

async function run() {
  console.log("[Uji RPG Overhaul] Menguji Balik Balok 90° (Legacy of Kain), Bacaan Prasasti, Kombo Slash, Floating Joystick, Dropdown Server, Split Hero Select & Tas Paper-Doll...");

  // 1. Server-Authoritative Test: Legacy of Kain 90° Rune Block Flip + Ancient Inscription!
  const roomCode = "BALOK90_" + Date.now().toString(36).slice(-3).toUpperCase();
  const c1 = new Client(SERVER_WS);
  const rAyah = await c1.joinOrCreate("temple", { roomCode, role: "ayah", name: "Ayah", fresh: true });
  let inscriptionEntry = null;
  const flips = [];
  const slashes = [];
  rAyah.onMessage("puzzle_notice", () => {});
  rAyah.onMessage("collection_event", () => {});
  rAyah.onMessage("open_inscription", (d) => { inscriptionEntry = d; });
  rAyah.onMessage("block_flipped", (ev) => flips.push(ev));
  rAyah.onMessage("combat_event", (ev) => {
    if (ev?.type === "player_slash") slashes.push(ev);
  });

  await sleep(350);
  // Verify NO AI bots spawned by default!
  assert(rAyah.state.players.size === 1, `Harus 1 pemain asli saja tanpa AI bot, dapat ${rAyah.state.players.size}`);

  // Request Ancient Inscription
  rAyah.send("read_inscription", { chapter: 1 });
  await sleep(250);
  assert(Boolean(inscriptionEntry && inscriptionEntry.symbol === "☀"), "Prasasti Gerbang harus mengirim petunjuk lambang ☀ SURYA!");
  console.log("  -> Bacaan Prasasti Kuno (Lambang ☀ SURYA) LULUS!");

  // Teleport Ayah right behind the Rune Block (-5.6, 19.6) & flip block 90°!
  rAyah.send("debug_combat", { action: "teleport", x: -5.6, y: 0.15, z: 21.1 });
  await sleep(200);
  const zBefore = rAyah.state.puzzle.blockZ;
  rAyah.send("flip_block"); // Face 0 -> 1 (Bintang) + tumbles forward!
  await sleep(220);
  rAyah.send("debug_combat", { action: "teleport", x: -5.6, y: 0.15, z: rAyah.state.puzzle.blockZ + 1.4 });
  await sleep(150);
  rAyah.send("flip_block"); // Face 1 -> 2 (Surya ☀!)
  await sleep(250);
  assert(flips.length === 2 && rAyah.state.puzzle.blockFace === 2, `Balok harus terguling ke sisi 2 (☀ SURYA), dapat ${rAyah.state.puzzle.blockFace}`);
  assert(rAyah.state.puzzle.blockZ < zBefore, "Balok harus berguling maju saat dibalik 90°!");
  console.log(`  -> Balik Balok 90° ala Legacy of Kain (Z ${zBefore.toFixed(1)} -> ${rAyah.state.puzzle.blockZ.toFixed(1)}, Sisi -> ☀ SURYA) LULUS!`);

  // Test Fluid 3-Hit Combo Slash Broadcast
  rAyah.send("attack_now", { yaw: Math.PI });
  await sleep(430);
  rAyah.send("attack_now", { yaw: Math.PI });
  await sleep(250);
  assert(slashes.length >= 2 && slashes[0].comboStep === 1 && slashes[1].comboStep === 2, "Kombo serangan mulus 1->2 harus memancarkan player_slash");
  console.log("  -> Kombo Serangan Mulus + 3D Slash Event LULUS!");
  await rAyah.leave();

  // 2. Visual Verification via Chrome CDP (5 Screenshots across PC & Mobile!)
  const userDataDir = `d:\\Mabar\\adventure-ayah-anak\\.tmp_chrome_ov_${Date.now()}`;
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

    // Shot 1: Official RPG Launcher Landing Page (PC 1280x720)
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: `${SERVER_HTTP}/?quality=low` });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", { expression: "Boolean(window.__LANDING_READY__)", returnByValue: true });
      if (r?.result?.value === true) break;
      await sleep(300);
    }
    await sleep(1400);
    const s1 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\overhaul_1_landing_pc.png", Buffer.from(s1.data, "base64"));
    console.log("  -> Saved screenshots/overhaul_1_landing_pc.png");

    // Shot 2: Split-Stage Character Select + Server Dropdown (PC 1280x720)
    await send("Page.navigate", { url: `${SERVER_HTTP}/?charselect=1&quality=low` });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", { expression: "Boolean(window.__CHARSELECT_READY__)", returnByValue: true });
      if (r?.result?.value === true) break;
      await sleep(300);
    }
    await sleep(1400);
    const srvCount = (await send("Runtime.evaluate", { expression: 'document.getElementById("select-server")?.options?.length || 0', returnByValue: true })).result.value;
    assert(srvCount >= 4, `Dropdown Pilih Server harus punya >= 4 pilihan, dapat ${srvCount}`);
    const s2 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\overhaul_2_charselect_split_pc.png", Buffer.from(s2.data, "base64"));
    console.log("  -> Saved screenshots/overhaul_2_charselect_split_pc.png");

    // Shot 3: RPG Paper-Doll + 64x64 Icon Slot Grid Bag (PC 1280x720)
    const uiRoom = "OVERHAUL_" + Date.now().toString(36).slice(-3).toUpperCase();
    await send("Page.navigate", { url: `${SERVER_HTTP}/?autojoin=${uiRoom}&role=ayah&name=Ayah&quality=low` });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", { expression: "Boolean(window.__GAME_READY__)", returnByValue: true });
      if (r?.result?.value === true) break;
      await sleep(300);
    }
    // Clear ambient courtyard skeletons during UI modal inspection so Ayah stays standing strong for Shot 5!
    await send("Runtime.evaluate", {
      expression: 'window.__ROOM__?.send("debug_combat", { action: "clear_enemies" }); window.__OPEN_COLLECTION__("inventory")',
    });
    await sleep(1400);
    const s3 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\overhaul_3_bag_paperdoll_pc.png", Buffer.from(s3.data, "base64"));
    console.log("  -> Saved screenshots/overhaul_3_bag_paperdoll_pc.png");

    // Shot 4: Mobile (844x390) — Illustrated Ancient Inscription Modal ("Baca Prasasti")
    await send("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
    await send("Runtime.evaluate", {
      expression: `
        document.getElementById("collection-modal")?.classList.add("hidden");
        window.__ROOM__?.send("read_inscription", { chapter: 1 });
      `,
    });
    await sleep(1000);
    const s4 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\overhaul_4_prasasti_panduan_hp.png", Buffer.from(s4.data, "base64"));
    console.log("  -> Saved screenshots/overhaul_4_prasasti_panduan_hp.png");

    // Shot 5: Mobile (844x390) — 3D Waypoint Arrow + Rune Block 90° Flip Button + Beacon!
    await send("Runtime.evaluate", {
      expression: `
        document.getElementById("inscription-modal")?.classList.add("hidden");
        document.getElementById("btn-insc-close")?.click();
        window.__ROOM__?.send("debug_combat", { action: "clear_enemies" });
        window.__ROOM__?.send("debug_combat", { action: "teleport", x: -5.3, y: 0.15, z: 21.1 });
        window.__SET_CAMERA__(0.18, 0.44, 7.6);
      `,
    });
    await sleep(1300);
    const s5 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\overhaul_5_balik_balok_hp.png", Buffer.from(s5.data, "base64"));
    console.log("  -> Saved screenshots/overhaul_5_balik_balok_hp.png");

    assert(browserErrors.length === 0, `Ada browser console error: ${browserErrors.join("; ")}`);
    ws.close();
  } finally {
    chrome.kill();
    await sleep(400);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }

  console.log("[Uji RPG Overhaul] SEMUA PENGUJIAN LULUS SEMPURNA!");
}

run().catch((err) => {
  console.error("[Uji RPG Overhaul] GAGAL:", err);
  process.exit(1);
});
