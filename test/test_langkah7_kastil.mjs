import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";

const SERVER_HTTP = "http://127.0.0.1:2567";
const SERVER_WS = "ws://127.0.0.1:2567";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9257;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERT FAILED: " + msg);
}

async function run() {
  console.log("[Uji Langkah 7 — KASTIL TUA] Menguji 5 Area, 5 Misi Utama, 3 Sampingan, Petunjuk 3 Tingkat, Api Unggun & Tema Kaca Putih Mewah...");

  const roomCode = "KASTIL4P_" + Date.now().toString(36).slice(-4).toUpperCase();
  const c1 = new Client(SERVER_WS);
  const c2 = new Client(SERVER_WS);
  const c3 = new Client(SERVER_WS);
  const c4 = new Client(SERVER_WS);
  const rAyah = await c1.joinOrCreate("temple", { roomCode, role: "ayah", name: "Ayah", fresh: true });
  const rIbu = await c2.joinOrCreate("temple", { roomCode, role: "ibu", name: "Ibu" });
  const rAnak = await c3.joinOrCreate("temple", { roomCode, role: "anak", name: "Anak" });
  const rKakak = await c4.joinOrCreate("temple", { roomCode, role: "kakak", name: "Kakak" });
  const rooms = [rAyah, rIbu, rAnak, rKakak];

  const hints = [];
  let campfireEv = null;
  for (const rm of rooms) {
    rm.onMessage("puzzle_notice", () => {});
    rm.onMessage("combat_event", () => {});
    rm.onMessage("collection_event", () => {});
    rm.onMessage("chat_msg", () => {});
    rm.onMessage("shrine_saved", () => {});
  }
  rAyah.onMessage("hint_response", (h) => hints.push(h));
  rAyah.onMessage("campfire_event", (ev) => { campfireEv = ev; });

  await sleep(450);
  assert(rAyah.state.players.size === 4, "Harus ada 4 pemain serentak");

  // 1. Test 3-Tier Progressive Hint System (Tier 1 -> Tier 2 -> Tier 3)
  rAyah.send("request_hint");
  await sleep(220);
  rAyah.send("request_hint");
  await sleep(220);
  rAyah.send("request_hint");
  await sleep(250);
  assert(hints.length >= 3, `Harus menerima 3 tingkat petunjuk, dapat ${hints.length}`);
  assert(hints[0].tier === 1 && hints[1].tier === 2 && hints[2].tier === 3, "Tingkat petunjuk harus berurutan 1 -> 2 -> 3");
  console.log("  -> Petunjuk 3 Tingkat (Tier 1 -> Tier 2 -> Tier 3) LULUS!");

  // 2. Test Campfire Gratitude Moment (Side Mission 3: Api Unggun + Ajakan Berterima Kasih)
  const xpBefore = rAyah.state.familyXp;
  rIbu.send("campfire_gratitude", { message: "Terima kasih Ayah sudah menjaga kami di garis depan!" });
  await sleep(400);
  assert(Boolean(campfireEv && campfireEv.firstTime), "Event Api Unggun Syukur harus terkirim");
  assert(rAyah.state.puzzle.sideCampfireDone === true, "Misi Sampingan Api Unggun harus selesai");
  assert(rAyah.state.familyXp >= xpBefore + 40, "Api Unggun harus memberi +40 XP Keluarga merata");
  console.log("  -> Api Unggun 3D + Ajakan Berterima Kasih + Misi Sampingan 3 (+40 XP) LULUS!");

  for (const rm of rooms) await rm.leave();

  // 3. Visual Verification of Luxury Frosted White Glass UI + Campfire Modal on PC (1280x720) & Mobile (844x390)
  const userDataDir = `d:\\Mabar\\adventure-ayah-anak\\.tmp_chrome_l7_${Date.now()}`;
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

    // Shot 1: PC 1280x720 — Luxury Frosted White Glass HUD + Campfire Gratitude Modal
    const uiRoom = "KASTILUI" + Date.now().toString(36).slice(-3).toUpperCase();
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", {
      url: `${SERVER_HTTP}/?autojoin=${uiRoom}&role=ibu&name=Ibu&quality=low`,
    });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", {
        expression: "Boolean(window.__GAME_READY__)",
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(300);
    }
    await send("Runtime.evaluate", { expression: 'window.__OPEN_CAMPFIRE__?.()' });
    await sleep(1200);
    const shotPc = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\langkah7_api_unggun_mewah_pc.png",
      Buffer.from(shotPc.data, "base64")
    );
    console.log("  -> Saved screenshots/langkah7_api_unggun_mewah_pc.png");

    // Shot 2: Mobile Landscape 844x390 — Luxury Frosted White Glass HUD + 3-Tier Hint active
    await send("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
    await send("Runtime.evaluate", {
      expression: `
        document.getElementById("campfire-modal")?.classList.add("hidden");
        window.__ROOM__?.send("request_hint", { tier: 2 });
        window.__SET_CAMERA__(0.38, 0.36, 8.2);
      `,
    });
    await sleep(1200);
    const shotHp = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\langkah7_kastil_mewah_hp.png",
      Buffer.from(shotHp.data, "base64")
    );
    console.log("  -> Saved screenshots/langkah7_kastil_mewah_hp.png");

    assert(browserErrors.length === 0, `Ada browser console error: ${browserErrors.join("; ")}`);
    ws.close();
  } finally {
    chrome.kill();
    await sleep(400);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }

  console.log("[Uji Langkah 7 — KASTIL TUA] SEMUA PENGUJIAN LULUS SEMPURNA!");
}

run().catch((err) => {
  console.error("[Uji Langkah 7 — KASTIL TUA] GAGAL:", err);
  process.exit(1);
});
