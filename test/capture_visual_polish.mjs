import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9258;

async function main() {
  const roomCode = "POLISH4P";
  const c1 = new Client("ws://127.0.0.1:2567");
  const c2 = new Client("ws://127.0.0.1:2567");
  const c3 = new Client("ws://127.0.0.1:2567");
  const rAyah = await c1.joinOrCreate("temple", { roomCode, role: "ayah", appearanceId: "ayah_panglima", name: "Ayah" });
  const rAnak = await c2.joinOrCreate("temple", { roomCode, role: "anak", appearanceId: "anak_penyihir", name: "Anak" });
  const rKakak = await c3.joinOrCreate("temple", { roomCode, role: "kakak", appearanceId: "kakak_pemanah", name: "Kakak/Adik" });
  for (const r of [rAyah, rAnak, rKakak]) {
    r.onMessage("combat_event", () => {});
    r.onMessage("puzzle_notice", () => {});
    r.onMessage("chat_msg", () => {});
  }
  rAyah.send("debug_combat", { action: "clear_enemies" });

  const userDataDir = "d:\\Mabar\\adventure-ayah-anak\\screenshots\\.chrome_tmp_polish";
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
    ws.addEventListener("message", (ev) => {
      const data = JSON.parse(ev.data);
      if (data.id && pending.has(data.id)) {
        const { resolve, reject } = pending.get(data.id);
        pending.delete(data.id);
        if (data.error) reject(new Error(data.error.message));
        else resolve(data.result);
      } else if (data.method === "Runtime.consoleAPICalled" && data.params.type === "error") {
        console.log("[Browser error]", (data.params.args || []).map((a) => a.value ?? a.description).join(" "));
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

    // 1. Character Select Screen (PC 1280x720) with Spotlight + Additive Glow + Checkmarks!
    await send("Page.navigate", { url: "http://127.0.0.1:2567/?charselect=1&quality=low" });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", {
        expression: "Boolean(window.__CHARSELECT_READY__)",
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(300);
    }
    await send("Runtime.evaluate", {
      expression: `
        document.querySelector(".cs-app-btn[data-appearance='ayah_panglima']")?.click();
        document.querySelector(".cs-hero-btn[data-role='ibu']")?.click();
      `,
    });
    await sleep(1400);
    const shot1 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\polish_pilih_karakter_pc.png", Buffer.from(shot1.data, "base64"));
    console.log("Saved polish_pilih_karakter_pc.png");

    // 2. In-Game HUD (PC 1280x720 with touch=1 to show all controls + Circular Radar + Compass + Panduan Peta + Contextual Button!)
    await send("Page.navigate", {
      url: `http://127.0.0.1:2567/?autojoin=${roomCode}&role=ibu&name=Ibu&touch=1&quality=low`,
    });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", {
        expression: "Boolean(window.__GAME_READY__)",
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(300);
    }

    // Place Ibu near the wooden drum so the Golden Contextual Interaction Button pops up automatically!
    rAyah.send("debug_combat", { action: "teleport", x: 1.4, y: 0.15, z: 20.6 });
    rAnak.send("debug_combat", { action: "teleport", x: 3.1, y: 0.15, z: 20.9 });
    rKakak.send("debug_combat", { action: "teleport", x: 0.0, y: 0.15, z: 21.1 });
    await send("Runtime.evaluate", {
      expression: `
        window.__ROOM__.send("debug_combat", { action: "teleport", x: 4.4, y: 0.15, z: 20.4 });
        window.__SET_CAMERA__(0.22, 0.34, 7.6);
      `,
    });
    await sleep(1500);
    const shot2 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\polish_hud_gameplay_pc.png", Buffer.from(shot2.data, "base64"));
    console.log("Saved polish_hud_gameplay_pc.png");

    // 3. Same Live In-Game HUD on Mobile Landscape (844x390) to verify zero overlapping UI!
    await send("Emulation.setDeviceMetricsOverride", {
      width: 844,
      height: 390,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await sleep(900);
    const shot3 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\polish_hud_gameplay_hp.png", Buffer.from(shot3.data, "base64"));
    console.log("Saved polish_hud_gameplay_hp.png");

    ws.close();
  } finally {
    chrome.kill();
    await rAyah.leave();
    await rAnak.leave();
    await rKakak.leave();
    await sleep(400);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }
  console.log("POLISH_SCREENSHOTS_DONE");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
