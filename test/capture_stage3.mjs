import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9235;

async function withCdpPage(url, actionFn) {
  const userDataDir = "d:\\Mabar\\adventure-ayah-anak\\screenshots\\.chrome_tmp_audit";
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
  const rAyah = await c1.joinOrCreate("temple", { roomCode: "AUDIT1", role: "ayah", name: "Ayah Budi" });
  const rPemanah = await c2.joinOrCreate("temple", { roomCode: "AUDIT1", role: "pemanah", name: "Sari" });
  for (const r of [rAyah, rPemanah]) {
    r.onMessage("combat_event", () => {});
    r.onMessage("puzzle_notice", () => {});
    r.onMessage("chat_msg", () => {});
  }

  rAyah.send("debug_combat", { action: "clear_enemies" });

  await withCdpPage(
    "http://127.0.0.1:2567/?autojoin=AUDIT1&role=anak&name=Raka&quality=high&touch=1",
    async (send) => {
      // --- SHOT 1: Zona 1 Courtyard (Sleek Heroes, Push/Pull Block & Drum, Mobile Touch Arc UI, Zero Text Clutter!) ---
      rAyah.send("debug_combat", { action: "teleport", x: -4.2, y: 0.15, z: 19.6 });
      rPemanah.send("debug_combat", { action: "teleport", x: 4.2, y: 0.15, z: 19.6 });
      await send("Runtime.evaluate", {
        expression: `window.__ROOM__.send("debug_combat", { action: "teleport", x: 0.0, y: 0.15, z: 21.0 });`,
      });
      await sleep(2200);

      const shot1 = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(
        "d:\\Mabar\\adventure-ayah-anak\\screenshots\\audit_zona1_mobile.png",
        Buffer.from(shot1.data, "base64")
      );
      console.log("Saved audit_zona1_mobile.png");

      // --- SHOT 2: Zona 2 Clean Pillared Hall (Lever Held -> Volumetric Golden Sunbeam Passing Through Open Gate to Mirror 2 & Balcony Crystal!) ---
      await send("Runtime.evaluate", {
        expression: `
          document.getElementById("btn-touch-toggle").click();
          window.__ROOM__.send("debug_combat", { action: "open_courtyard" });
          window.__ROOM__.send("debug_combat", { action: "teleport", x: 0.0, y: 0.15, z: 3.4 });
        `,
      });
      rPemanah.send("debug_combat", { action: "teleport", x: 4.6, y: 0.15, z: 4.4 }); // Holds Lever!
      rAyah.send("debug_combat", { action: "teleport", x: 9.2, y: 0.15, z: 0.4 });
      await sleep(200);
      while (rAyah.state.puzzle.mirror2Step !== 7) {
        rAyah.send("input", { mx: 0, mz: 0, interact: true });
        await sleep(70);
      }
      rAyah.send("debug_combat", { action: "teleport", x: -3.6, y: 0.15, z: 2.7 });
      await sleep(200);
      while (rAyah.state.puzzle.mirror1Step !== 2) {
        rAyah.send("input", { mx: 0, mz: 0, interact: true });
        await sleep(70);
      }
      await sleep(4500);

      const shot2 = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(
        "d:\\Mabar\\adventure-ayah-anak\\screenshots\\audit_zona2_cahaya.png",
        Buffer.from(shot2.data, "base64")
      );
      console.log("Saved audit_zona2_cahaya.png");
    }
  );

  await rAyah.leave();
  await rPemanah.leave();
  console.log("AUDIT_SCREENSHOTS_DONE");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
