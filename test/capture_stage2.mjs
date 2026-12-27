import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9231;

async function withCdpPage(url, actionFn) {
  const userDataDir = "d:\\Mabar\\adventure-ayah-anak\\screenshots\\.chrome_tmp2";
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
        if (data.params.type === "error") {
          const txt = (data.params.args || []).map((a) => a.value ?? a.description).join(" ");
          console.log("[Browser error]", txt);
        }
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

    for (let i = 0; i < 70; i++) {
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
  const r1 = await c1.joinOrCreate("temple", { roomCode: "FOTO_T2", role: "ayah", name: "Ayah Budi" });
  const r2 = await c2.joinOrCreate("temple", { roomCode: "FOTO_T2", role: "pemanah", name: "Sari" });
  r1.onMessage("combat_event", () => {});
  r2.onMessage("combat_event", () => {});

  await withCdpPage(
    "http://127.0.0.1:2567/?autojoin=FOTO_T2&role=anak&name=Raka&quality=high",
    async (send) => {
      // Reset fresh wave so all 3 enemy types + 3 players are cleanly framed
      r1.send("reset_wave");
      await sleep(1100);

      // Advance Ayah & Sari into melee clash with the Skeletons & trigger attacks
      for (let i = 0; i < 12; i++) {
        r1.send("input", { mx: 0.1, mz: -0.9, run: true });
        r2.send("input", { mx: -0.1, mz: -0.85, run: true });
        await sleep(55);
      }
      r1.send("input", { mx: 0, mz: 0, attack: true });
      r2.send("input", { mx: 0, mz: 0, attack: true });
      await sleep(220);

      const shot1 = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(
        "d:\\Mabar\\adventure-ayah-anak\\screenshots\\tahap2_combat.png",
        Buffer.from(shot1.data, "base64")
      );
      console.log("Saved tahap2_combat.png");

      // Now capture downed + teammate revive in progress!
      r2.send("debug_combat", { action: "force_down", targetId: r2.sessionId });
      await sleep(250);
      for (let i = 0; i < 10; i++) {
        const p1 = r1.state.players.get(r1.sessionId);
        const p2 = r1.state.players.get(r2.sessionId);
        const dx = p2.x - p1.x;
        const dz = p2.z - p1.z;
        const d = Math.hypot(dx, dz) || 1;
        r1.send("input", {
          mx: d > 1.2 ? dx / d : 0,
          mz: d > 1.2 ? dz / d : 0,
          run: true,
          revive: true,
        });
        await sleep(60);
      }
      await sleep(300);

      const shot2 = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(
        "d:\\Mabar\\adventure-ayah-anak\\screenshots\\tahap2_revive.png",
        Buffer.from(shot2.data, "base64")
      );
      console.log("Saved tahap2_revive.png");
    }
  );

  await r1.leave();
  await r2.leave();
  console.log("STAGE2_SCREENSHOTS_DONE");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
