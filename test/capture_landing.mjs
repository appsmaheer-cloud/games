import { spawn } from "node:child_process";
import fs from "node:fs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9241;

async function main() {
  const userDataDir = "d:\\Mabar\\adventure-ayah-anak\\screenshots\\.chrome_tmp_landing";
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

    await send("Page.navigate", { url: "http://127.0.0.1:2567/" });
    for (let i = 0; i < 180; i++) {
      const r = await send("Runtime.evaluate", {
        expression: "Boolean(window.__LANDING_READY__)",
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(300);
    }

    // Let Scene 0 (Live Courtyard Co-op Combat + Slash/Co-op Blast VFX) play a few beats!
    await sleep(1800);
    const shot1 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\landing_motion_tarung.png",
      Buffer.from(shot1.data, "base64")
    );
    console.log("Saved landing_motion_tarung.png");

    // Click Scene 2 ("Singgasana Bos") & "Daftar via Email" tab to test interactive reel switching!
    await send("Runtime.evaluate", {
      expression: `
        document.querySelector(".reel-btn[data-scene='2']").click();
        document.getElementById("tab-register").click();
      `,
    });
    await sleep(1900);
    const shot2 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\landing_motion_bos.png",
      Buffer.from(shot2.data, "base64")
    );
    console.log("Saved landing_motion_bos.png");

    ws.close();
  } finally {
    chrome.kill();
    await sleep(400);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }
  console.log("LANDING_SCREENSHOTS_DONE");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
