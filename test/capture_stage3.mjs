import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9233;

async function withCdpPage(url, actionFn) {
  const userDataDir = "d:\\Mabar\\adventure-ayah-anak\\screenshots\\.chrome_tmp3";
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
      } else if (data.method === "Runtime.consoleAPICalled" && data.params.type === "error") {
        const txt = (data.params.args || []).map((a) => a.value ?? a.description).join(" ");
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
    await send("Page.navigate", { url });

    for (let i = 0; i < 80; i++) {
      const r = await send("Runtime.evaluate", {
        expression: "Boolean(window.__GAME_READY__)",
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(300);
    }

    await actionFn(send);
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
  const rAyah = await c1.joinOrCreate("temple", { roomCode: "FOTO_T3", role: "ayah", name: "Ayah Budi" });
  const rPemanah = await c2.joinOrCreate("temple", { roomCode: "FOTO_T3", role: "pemanah", name: "Sari" });
  for (const r of [rAyah, rPemanah]) {
    r.onMessage("combat_event", () => {});
    r.onMessage("puzzle_notice", () => {});
    r.onMessage("chat_msg", () => {});
  }

  rAyah.send("debug_combat", { action: "clear_enemies" });

  await withCdpPage(
    "http://127.0.0.1:2567/?autojoin=FOTO_T3&role=anak&name=Raka&quality=high",
    async (send) => {
      // --- SCREENSHOT 1: Light World Hall Puzzles (Block + Lever + Golden Mirror Beam -> Focus Crystal!) ---
      rAyah.send("debug_combat", { action: "teleport", x: -8.4, y: 0.15, z: 6.45 });
      rPemanah.send("debug_combat", { action: "teleport", x: 5.0, y: 0.15, z: 4.2 });
      await sleep(200);

      // Push block onto plate so Puzzle 1 solves live
      for (let i = 0; i < 90; i++) {
        if (rAyah.state.puzzle.blockSolved) break;
        rAyah.send("input", { mx: 0, mz: -1 });
        await sleep(50);
      }
      rAyah.send("input", { mx: 0, mz: 0 });

      // Latch East Gate & align Mirror 1 (step 2) + Mirror 2 (step 7) -> unlocks North Balcony Gate!
      rAyah.send("debug_combat", { action: "teleport", x: 9.5, y: 0.15, z: 1.6 });
      await sleep(180);
      while (rAyah.state.puzzle.mirror2Step !== 7) {
        rAyah.send("input", { mx: 0, mz: 0, interact: true });
        await sleep(80);
      }
      rAyah.send("debug_combat", { action: "teleport", x: -3.6, y: 0.15, z: 2.6 });
      await sleep(180);
      while (rAyah.state.puzzle.mirror1Step !== 2) {
        rAyah.send("input", { mx: 0, mz: 0, interact: true });
        await sleep(80);
      }
      await sleep(1200);

      const shot1 = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(
        "d:\\Mabar\\adventure-ayah-anak\\screenshots\\tahap3_light_puzzles.png",
        Buffer.from(shot1.data, "base64")
      );
      console.log("Saved tahap3_light_puzzles.png");

      // --- SCREENSHOT 2: Shadow World Open Gate, Glowing Cyan Shadow Bridge & Co-op Chat Guidance ---
      rAyah.send("debug_combat", { action: "teleport", x: 0.0, y: 4.15, z: -16.2 });
      rPemanah.send("debug_combat", { action: "teleport", x: -3.8, y: 4.15, z: -18.5 });
      await send("Runtime.evaluate", {
        expression: `
          window.__ROOM__.send("debug_combat", { action: "teleport", x: -1.8, y: 4.15, z: -17.6 });
          window.__ROOM__.send("toggle_shadow");
          window.__ROOM__.send("chat", { text: "Ayah lurus lalu belok KIRI! Angka Bayang = 7" });
        `,
      });
      await sleep(12000);

      const shot2 = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(
        "d:\\Mabar\\adventure-ayah-anak\\screenshots\\tahap3_shadow_bridge.png",
        Buffer.from(shot2.data, "base64")
      );
      console.log("Saved tahap3_shadow_bridge.png");
    }
  );

  await rAyah.leave();
  await rPemanah.leave();
  console.log("STAGE3_SCREENSHOTS_DONE");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

