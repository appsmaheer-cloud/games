import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9229;

async function cdpCapture(url, outPath) {
  const userDataDir = "d:\\Mabar\\adventure-ayah-anak\\screenshots\\.chrome_tmp";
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
    for (let i = 0; i < 30; i++) {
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
      } else if (data.method === "Runtime.consoleAPICalled") {
        const txt = (data.params.args || []).map((a) => a.value ?? a.description).join(" ");
        if (data.params.type === "error" || data.params.type === "warning") {
          console.log(`[Browser ${data.params.type}]`, txt);
        }
      } else if (data.method === "Runtime.exceptionThrown") {
        console.log("[Browser exception]", data.params.exceptionDetails?.text);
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

    await send("Page.navigate", { url });

    // Wait until game joins room and renders frames
    for (let i = 0; i < 60; i++) {
      const r = await send("Runtime.evaluate", {
        expression: "Boolean(window.__GAME_READY__)",
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(300);
    }

    // Let camera & animations settle smoothly for 1.8s
    await sleep(1800);

    const shot = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(outPath, Buffer.from(shot.data, "base64"));
    ws.close();
  } finally {
    chrome.kill();
    await sleep(400);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }
}

async function main() {
  const c1 = new Client("ws://127.0.0.1:2567");
  const c2 = new Client("ws://127.0.0.1:2567");
  const r1 = await c1.joinOrCreate("temple", { roomCode: "FOTO03", role: "ayah", name: "Ayah Budi" });
  const r2 = await c2.joinOrCreate("temple", { roomCode: "FOTO03", role: "pemanah", name: "Sari" });

  // Move Ayah (left-center) and Sari (right-center near staircase)
  for (let i = 0; i < 16; i++) {
    r1.send("input", { mx: -0.2, mz: -0.75, run: false, jump: false });
    r2.send("input", { mx: 0.15, mz: -0.85, run: true, jump: false });
    await sleep(50);
  }
  r1.send("input", { mx: 0.2, mz: 0.35, run: false, jump: false });
  r2.send("input", { mx: -0.25, mz: 0.35, run: false, jump: false });
  await sleep(160);
  r1.send("input", { mx: 0, mz: 0, run: false, jump: false });
  r2.send("input", { mx: 0, mz: 0, run: false, jump: false });

  console.log("Capturing 3-player in-game hall via CDP...");
  await cdpCapture(
    "http://127.0.0.1:2567/?autojoin=FOTO03&role=anak&name=Raka&quality=high",
    "d:\\Mabar\\adventure-ayah-anak\\screenshots\\tahap1_3players.png"
  );

  await r1.leave();
  await r2.leave();
  console.log("CDP_SCREENSHOT_DONE");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
