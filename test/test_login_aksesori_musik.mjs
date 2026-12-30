import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";

const SERVER_HTTP = "http://127.0.0.1:2567";
const SERVER_WS = "ws://127.0.0.1:2567";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9268;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERT FAILED: " + msg);
}

async function run() {
  console.log("[Uji Login 1234 + Aksesori 3D + Musik Default Mati] Memulai pengujian...");

  // 1. Verify SoundEngine defaults to OFF ("mati")!
  const soundSrc = fs.readFileSync("d:\\Mabar\\adventure-ayah-anak\\public\\audio\\SoundEngine.js", "utf8");
  assert(soundSrc.includes('this.presetId = "mati"'), "SoundEngine default harus mati!");
  assert(soundSrc.includes("ambient_alam"), "SoundEngine harus menyediakan opsi ambient_alam!");
  console.log("  -> Musik Default Mati (Hanya SFX Bersih + Ambient Alam Opsional) LULUS!");

  // 2. Verify Quick Enter Login API (no registration form needed, default PIN 1234)
  const testCode = "FAM" + Date.now().toString(36).slice(-4).toUpperCase();
  const q1 = await fetch(`${SERVER_HTTP}/api/family/quick_enter`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ familyCode: testCode, pin: "1234" }),
  });
  const d1 = await q1.json();
  assert(q1.ok && d1.ok && d1.token && d1.family?.familyCode === testCode, "Quick enter kode baru harus otomatis membuat & login");

  const q2 = await fetch(`${SERVER_HTTP}/api/family/quick_enter`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ familyCode: testCode, pin: "1234" }),
  });
  const d2 = await q2.json();
  assert(q2.ok && d2.ok && d2.token, "Quick enter kode lama + PIN 1234 harus langsung login");

  const qBad = await fetch(`${SERVER_HTTP}/api/family/quick_enter`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ familyCode: testCode, pin: "9999" }),
  });
  assert(qBad.status === 400 || qBad.status === 401, "PIN salah harus ditolak");
  console.log(`  -> Login Cepat Tanpa Daftar (${testCode} + PIN 1234) LULUS!`);

  // 3. Verify 2-Player Multiplayer Accessory Sync via Colyseus
  const roomCode = "ACC_" + Date.now().toString(36).slice(-3).toUpperCase();
  const c1 = new Client(SERVER_WS);
  const c2 = new Client(SERVER_WS);
  const r1 = await c1.joinOrCreate("temple", {
    roomCode,
    role: "ayah",
    name: "Ayah",
    headAccId: "mahkota_emas",
    backAccId: "sayap_cahaya",
    cosmeticAuraId: "aura_surya",
  });
  const r2 = await c2.joinOrCreate("temple", {
    roomCode,
    role: "ibu",
    name: "Ibu",
    headAccId: "tiara_zamrud",
    backAccId: "syal_emas",
  });
  for (const r of [r1, r2]) {
    r.onMessage("puzzle_notice", () => {});
    r.onMessage("combat_event", () => {});
    r.onMessage("tactical_op", () => {});
  }
  await sleep(450);
  const pAyahSeenByIbu = r2.state.players.get(r1.sessionId);
  assert(pAyahSeenByIbu?.headAccId === "mahkota_emas" && pAyahSeenByIbu?.backAccId === "sayap_cahaya", "Aksesori 3D harus tersinkron antar pemain!");
  console.log("  -> Sinkronisasi Aksesori 3D Multiplayer (Mahkota Emas + Sayap Cahaya) LULUS!");
  await r1.leave();
  await r2.leave();

  // 4. Visual Capture (Landing Quick PIN 1234 + Character Select with Crown & Light Wings PC + HP)
  const userDataDir = `d:\\Mabar\\adventure-ayah-anak\\.tmp_chrome_acc_${Date.now()}`;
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

    // Shot 1: Simplified Quick-Enter Landing (Kode Keluarga + PIN 1234, zero register tab!)
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: `${SERVER_HTTP}/?quality=low` });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", { expression: "Boolean(window.__LANDING_READY__)", returnByValue: true });
      if (r?.result?.value === true) break;
      await sleep(300);
    }
    await sleep(900);
    const s1 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\aksesori_1_login_1234_pc.png", Buffer.from(s1.data, "base64"));
    console.log("  -> Saved screenshots/aksesori_1_login_1234_pc.png");

    // Shot 2: Character Select with Live 3D Crown + Light Wings + 4-Tab Accessory Picker (PC)
    await send("Page.navigate", { url: `${SERVER_HTTP}/?charselect=1&quality=low` });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", { expression: "Boolean(window.__CHARSELECT_READY__)", returnByValue: true });
      if (r?.result?.value === true) break;
      await sleep(300);
    }
    await sleep(600);
    await send("Runtime.evaluate", {
      expression: `
        document.querySelector('[data-acctab="head"]')?.click();
        document.querySelectorAll('.cs-acc-chip')[1]?.click(); // Mahkota Emas
        document.querySelector('[data-acctab="back"]')?.click();
        document.querySelectorAll('.cs-acc-chip')[4]?.click(); // Sayap Cahaya
      `,
    });
    await sleep(900);
    const s2 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\aksesori_2_charselect_3d_pc.png", Buffer.from(s2.data, "base64"));
    console.log("  -> Saved screenshots/aksesori_2_charselect_3d_pc.png");

    // Shot 3: Character Select with Live 3D Accessories on Mobile Landscape (844x390)
    await send("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
    await sleep(800);
    const s3 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("d:\\Mabar\\adventure-ayah-anak\\screenshots\\aksesori_3_charselect_3d_hp.png", Buffer.from(s3.data, "base64"));
    console.log("  -> Saved screenshots/aksesori_3_charselect_3d_hp.png");

    assert(browserErrors.length === 0, `Ada browser console error: ${browserErrors.join("; ")}`);
    ws.close();
  } finally {
    chrome.kill();
    await sleep(400);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }

  console.log("[Uji Login 1234 + Aksesori 3D + Musik Default Mati] SEMUA PENGUJIAN LULUS SEMPURNA!");
}

run().catch((err) => {
  console.error("[Uji Login 1234 + Aksesori 3D] GAGAL:", err);
  process.exit(1);
});
