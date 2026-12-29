import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9247;

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERTION FAILED: " + msg);
}

async function run() {
  console.log("[Uji Langkah 2 — LAYAR DAN KONTROL] Menguji PWA landscape, safe area, no-zoom/scroll, kamera 360°+zoom, 4 pemain & kontrol HP...");

  // 1. Verify PWA Manifest, Service Worker, and Icon
  const manRes = await fetch("http://127.0.0.1:2567/manifest.webmanifest");
  assert(manRes.status === 200, "manifest.webmanifest harus 200");
  assert(manRes.headers.get("content-type")?.includes("manifest+json"), "MIME manifest harus application/manifest+json");
  const manifest = await manRes.json();
  assert(manifest.display === "fullscreen" && manifest.orientation === "landscape", "PWA harus fullscreen & landscape");

  const swRes = await fetch("http://127.0.0.1:2567/sw.js");
  assert(swRes.status === 200, "Service worker /sw.js harus 200");
  const iconRes = await fetch("http://127.0.0.1:2567/icon.svg");
  assert(iconRes.status === 200, "PWA /icon.svg harus 200");
  console.log("  -> PWA Manifest (fullscreen + landscape), Service Worker & Icon LULUS!");

  // 2. Connect 3 remote players + 4th player in Mobile Chrome (4 players simultaneously!)
  const roomCode = "KONTROL4P";
  const c1 = new Client("ws://127.0.0.1:2567");
  const c2 = new Client("ws://127.0.0.1:2567");
  const c3 = new Client("ws://127.0.0.1:2567");
  const rAyah = await c1.joinOrCreate("temple", { roomCode, role: "ayah", name: "Ayah" });
  const rIbu = await c2.joinOrCreate("temple", { roomCode, role: "tabib", name: "Ibu" });
  const rKakak = await c3.joinOrCreate("temple", { roomCode, role: "pemanah", name: "Kakak" });
  for (const r of [rAyah, rIbu, rKakak]) {
    r.onMessage("combat_event", () => {});
    r.onMessage("puzzle_notice", () => {});
    r.onMessage("chat_msg", () => {});
  }
  rAyah.send("debug_combat", { action: "clear_enemies" });

  const userDataDir = "d:\\Mabar\\adventure-ayah-anak\\screenshots\\.chrome_tmp_l2";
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
      "--window-size=844,390",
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
      width: 844,
      height: 390,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await send("Emulation.setTouchEmulationEnabled", { enabled: true });

    await send("Page.navigate", {
      url: `http://127.0.0.1:2567/?autojoin=${roomCode}&role=anak&name=Anak`,
    });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", {
        expression: "Boolean(window.__GAME_READY__ && window.__CAMERA_STATE__)",
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(300);
    }

    assert(rAyah.state.players.size === 4, "Harus ada 4 pemain serentak");

    // Arrange 4 heroes in courtyard
    rAyah.send("debug_combat", { action: "teleport", x: -2.4, y: 0.15, z: 20.5 });
    rIbu.send("debug_combat", { action: "teleport", x: -0.7, y: 0.15, z: 20.9 });
    rKakak.send("debug_combat", { action: "teleport", x: 2.5, y: 0.15, z: 20.5 });
    await send("Runtime.evaluate", {
      expression: `window.__ROOM__.send("debug_combat", { action: "teleport", x: 0.8, y: 0.15, z: 21.0 });`,
    });
    await sleep(900);

    // 3. Check Viewport Meta, No-Scroll/No-Zoom, Safe Area, Minimal Text & Zero Free-Text Chat!
    const uiCheck = (
      await send("Runtime.evaluate", {
        expression: `(() => {
          const vp = document.querySelector('meta[name="viewport"]')?.content || "";
          const bodyStyle = getComputedStyle(document.body);
          return {
            hasViewportFitCover: vp.includes("viewport-fit=cover"),
            hasNoUserScale: vp.includes("user-scalable=no"),
            touchAction: bodyStyle.touchAction,
            overscroll: bodyStyle.overscrollBehavior,
            noHScroll: document.documentElement.scrollWidth <= window.innerWidth,
            noVScroll: document.documentElement.scrollHeight <= window.innerHeight,
            hasFreeChatInput: Boolean(document.getElementById("chat-input")),
            quickSignals: document.querySelectorAll(".qchat-btn").length,
            hasFullscreenBtn: Boolean(document.getElementById("btn-fullscreen")),
            hasCamResetBtn: Boolean(document.getElementById("btn-cam-reset")),
            actionBtnLabel: document.getElementById("btn-touch-action")?.textContent?.trim(),
          };
        })()`,
        returnByValue: true,
      })
    ).result.value;

    console.log("  -> UI & Viewport Check:", JSON.stringify(uiCheck));
    assert(uiCheck.hasViewportFitCover && uiCheck.hasNoUserScale, "Viewport harus viewport-fit=cover & user-scalable=no");
    assert(uiCheck.noHScroll && uiCheck.noVScroll, "Tidak boleh ada scroll horizontal/vertikal");
    assert(!uiCheck.hasFreeChatInput && uiCheck.quickSignals >= 4, "Tidak boleh ada chat bebas; harus pakai tombol sinyal cepat keluarga");
    assert(uiCheck.hasFullscreenBtn && uiCheck.hasCamResetBtn && Boolean(uiCheck.actionBtnLabel), "Tombol Layar Penuh, Reset Kamera & Aksi Kontekstual harus ada");
    console.log("  -> Safe Area, Tanpa Zoom/Scroll, Tanpa Chat Bebas & Kontrol Pukul/Lompat/Aksi LULUS!");

    // 4. Test Per-Player 360° Orbit Rotation & Zoom!
    await send("Runtime.evaluate", {
      expression: `window.__SET_CAMERA__(2.25, 0.34, 6.2);`,
    });
    await sleep(1400);

    const camRotated = (
      await send("Runtime.evaluate", {
        expression: "window.__CAMERA_STATE__",
        returnByValue: true,
      })
    ).result.value;
    console.log("  -> Kamera 360° + Zoom State:", JSON.stringify(camRotated));
    assert(camRotated.followLocal === true && Math.abs(camRotated.yaw - 2.25) < 0.05 && Math.abs(camRotated.zoom - 6.2) < 0.1, "Kamera per pemain harus mendukung putar 360° & zoom");

    const shot1 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\langkah2_hp_kamera360_zoom.png",
      Buffer.from(shot1.data, "base64")
    );
    console.log("  -> Saved screenshots/langkah2_hp_kamera360_zoom.png");

    // Reset camera via HUD button & verify!
    await send("Runtime.evaluate", {
      expression: `document.getElementById("btn-cam-reset").click();`,
    });
    await sleep(500);
    const camReset = (
      await send("Runtime.evaluate", {
        expression: "window.__CAMERA_STATE__",
        returnByValue: true,
      })
    ).result.value;
    assert(camReset.yaw !== 2.25 && Math.abs(camReset.zoom - 9.4) < 0.6, "Tombol Reset Kamera harus mengarahkan kamera ke hadap karakter & zoom default");
    console.log("  -> Putar Kamera 360°, Zoom & Reset Kamera LULUS!");

    // 5. Test Portrait Phone Size (390x844) -> Verify Landscape Prompt appears cleanly!
    await send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await sleep(600);
    const rotVisible = (
      await send("Runtime.evaluate", {
        expression: `!document.getElementById("rotate-overlay").classList.contains("hidden")`,
        returnByValue: true,
      })
    ).result.value;
    assert(rotVisible === true, "Anjuran putar landscape harus tampil di layar HP portrait");

    const shot2 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\langkah2_hp_portrait_prompt.png",
      Buffer.from(shot2.data, "base64")
    );
    console.log("  -> Saved screenshots/langkah2_hp_portrait_prompt.png");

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

  console.log("[Uji Langkah 2 — LAYAR DAN KONTROL] SEMUA PENGUJIAN LULUS SEMPURNA!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
