import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";

const SERVER_HTTP = "http://127.0.0.1:2567";
const SERVER_WS = "ws://127.0.0.1:2567";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9258;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERT FAILED: " + msg);
}

async function api(pathname, method = "GET", body = null, token = "") {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const res = await fetch(`${SERVER_HTTP}${pathname}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function run() {
  console.log("[Uji Langkah 8 — ADMIN] Menguji kelola soal, angka keseimbangan game, hadiah XP/barang, room aktif & simpanan...");

  // 1. Admin Login
  const login = await api("/api/admin/login", "POST", {
    username: process.env.ADMIN_USER || "admin",
    password: process.env.ADMIN_PASSWORD || "admin@123",
  });
  assert(login.status === 200 && login.data.ok && login.data.token, "Login admin gagal");
  const adminToken = login.data.token;

  // 2. Register a test family & grant XP + Shards + Cosmetic from Admin
  const famCode = "ADM" + Date.now().toString(36).slice(-5).toUpperCase();
  const famReg = await api("/api/family/register", "POST", {
    familyCode: famCode,
    pin: "1357",
    familyName: "Keluarga Admin Uji",
  });
  assert(famReg.data.ok, "Register keluarga uji gagal");

  const grantRes = await api(
    "/api/admin/families/grant",
    "POST",
    { familyCode: famCode, slotId: 1, addXp: 150, addShards: 80, unlockCosmeticId: "aura_surya" },
    adminToken
  );
  assert(grantRes.data.ok && grantRes.data.slot.familyXp >= 150 && grantRes.data.slot.lightShards >= 120, "Hadiah XP/Serpihan dari Admin gagal");
  assert(grantRes.data.slot.unlockedCosmetics.includes("aura_surya"), "Buka kosmetik dari Admin gagal");
  console.log(`  -> Admin Hadiah XP (+150), Serpihan (+80) & Kosmetik (aura_surya) ke ${famCode} Slot 1 LULUS!`);

  // 3. Game Balance live effect on 4-player room (xpMultiplier = 2.0)
  const balSet = await api("/api/admin/balance", "POST", { xpMultiplier: 2.0, shardMultiplier: 2.0 }, adminToken);
  assert(balSet.data.ok && balSet.data.balance.xpMultiplier === 2.0, "Update balance gagal");

  const roomCode = "ADMIN4P_" + Date.now().toString(36).slice(-3).toUpperCase();
  const c1 = new Client(SERVER_WS);
  const c2 = new Client(SERVER_WS);
  const c3 = new Client(SERVER_WS);
  const c4 = new Client(SERVER_WS);
  const rAyah = await c1.joinOrCreate("temple", { roomCode, role: "ayah", name: "Ayah", fresh: true });
  const rIbu = await c2.joinOrCreate("temple", { roomCode, role: "ibu", name: "Ibu" });
  const rAnak = await c3.joinOrCreate("temple", { roomCode, role: "anak", name: "Anak" });
  const rKakak = await c4.joinOrCreate("temple", { roomCode, role: "kakak", name: "Kakak" });
  const rooms = [rAyah, rIbu, rAnak, rKakak];
  for (const rm of rooms) {
    rm.onMessage("puzzle_notice", () => {});
    rm.onMessage("combat_event", () => {});
    rm.onMessage("collection_event", () => {});
    rm.onMessage("room_closed_by_admin", () => {});
  }
  await sleep(400);
  assert(rAyah.state.players.size === 4, "Harus ada 4 pemain aktif di room");

  rIbu.send("cast_heal"); // Base 20 XP * 2.0 = 40 XP!
  await sleep(400);
  assert(rAyah.state.familyXp >= 40, `Dengan xpMultiplier=2.0, XP harus >= 40, dapat ${rAyah.state.familyXp}`);
  console.log(`  -> Angka Keseimbangan Live (xpMultiplier 2.0 -> 4 pemain terima ${rAyah.state.familyXp} XP) LULUS!`);

  // Restore default balance (1.0)
  await api("/api/admin/balance", "POST", { xpMultiplier: 1.0, shardMultiplier: 1.0 }, adminToken);

  // 4. Verify Dashboard shows active room + family saves + close room from Admin
  const dash = await api("/api/admin/dashboard", "GET", null, adminToken);
  const liveMatch = (dash.data.rooms || []).find((r) => r.roomCode === roomCode);
  assert(Boolean(liveMatch), "Room aktif harus tampil di Dashboard Admin");
  assert((dash.data.families || []).some((f) => f.familyCode === famCode), "Simpanan keluarga harus tampil di Dashboard Admin");

  // 5. Capture PC (1280x720) & Mobile (844x390) screenshots of Admin Dashboard BEFORE closing room!
  const userDataDir = `d:\\Mabar\\adventure-ayah-anak\\.tmp_chrome_l8_${Date.now()}`;
  const chrome = spawn(CHROME, [
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${userDataDir}`,
    "--headless=new",
    "--no-first-run",
    "--no-default-browser-check",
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
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: `${SERVER_HTTP}/admin` });
    await sleep(700);
    await send("Runtime.evaluate", {
      expression: `localStorage.setItem("aaa_admin_token", ${JSON.stringify(adminToken)}); location.reload();`,
    });
    await sleep(1100);
    const shotPc = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\langkah8_admin_pc.png",
      Buffer.from(shotPc.data, "base64")
    );
    console.log("  -> Saved screenshots/langkah8_admin_pc.png");

    await send("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
    await sleep(500);
    const shotHp = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\langkah8_admin_hp.png",
      Buffer.from(shotHp.data, "base64")
    );
    console.log("  -> Saved screenshots/langkah8_admin_hp.png");

    assert(browserErrors.length === 0, `Ada error browser di /admin: ${browserErrors.join("; ")}`);
    ws.close();
  } finally {
    chrome.kill();
    await api(`/api/admin/rooms/${liveMatch.roomId}/close`, "POST", null, adminToken);
    await sleep(300);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }

  console.log("[Uji Langkah 8 — ADMIN] SEMUA PENGUJIAN LULUS SEMPURNA!");
}

run().catch((err) => {
  console.error("[Uji Langkah 8 — ADMIN] GAGAL:", err);
  process.exit(1);
});
