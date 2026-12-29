import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9244;

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERTION FAILED: " + msg);
}

function rawHttpGet(path, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.get(
      { host: "127.0.0.1", port: 2567, path, headers },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolve({
            status: res.statusCode,
            headers: res.headers,
            bytes: Buffer.concat(chunks).length,
          })
        );
      }
    );
    req.on("error", reject);
  });
}

async function run() {
  console.log("[Uji Langkah 1 — PERFORMA] Menguji kompresi aset, 4 pemain, InstancedMesh, muat per area & Mode Rendah otomatis di HP...");

  // 1. Verify HTTP Asset Compression (Brotli/Gzip) & ETag 304 Caching
  const rawGlbSize = fs.statSync("d:\\Mabar\\adventure-ayah-anak\\public\\assets\\kaykit\\characters\\Knight.glb").size;
  const compRes = await rawHttpGet("/assets/kaykit/characters/Knight.glb", {
    "Accept-Encoding": "br, gzip",
  });
  assert(compRes.status === 200, `Expected 200 for Knight.glb, got ${compRes.status}`);
  assert(
    compRes.headers["content-encoding"] === "br" || compRes.headers["content-encoding"] === "gzip",
    `Knight.glb harus terkompresi br/gzip, dapat: ${compRes.headers["content-encoding"]}`
  );
  const ratioPct = Math.round((1 - compRes.bytes / rawGlbSize) * 100);
  assert(compRes.bytes < rawGlbSize, "Ukuran terkompresi harus lebih kecil dari ukuran asli");
  console.log(
    `  -> Kompresi Aset (${compRes.headers["content-encoding"]}): Knight.glb ${(rawGlbSize / 1024).toFixed(0)} KB -> ${(compRes.bytes / 1024).toFixed(0)} KB (hemat ${ratioPct}%) LULUS!`
  );

  const etag = compRes.headers.etag;
  assert(etag, "ETag header harus ada");
  const res304 = await rawHttpGet("/assets/kaykit/characters/Knight.glb", {
    "Accept-Encoding": "br, gzip",
    "If-None-Match": etag,
  });
  assert(res304.status === 304, `Request dengan ETag harus 304 Not Modified, dapat ${res304.status}`);
  console.log("  -> Cache ETag (304 Not Modified) LULUS!");

  // 2. Connect 3 remote players + 4th player in Mobile Chrome (Total = 4 players simultaneously!)
  const roomCode = "PERF4P";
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

  // 3. Launch Headless Chrome in Mobile Landscape Size (844x390) as 4th Player (Anak)
  const userDataDir = "d:\\Mabar\\adventure-ayah-anak\\screenshots\\.chrome_tmp_l1";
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

    // Notice: NO ?quality= param -> verifies Auto-Low Mode on Mobile!
    await send("Page.navigate", {
      url: `http://127.0.0.1:2567/?autojoin=${roomCode}&role=anak&name=Anak`,
    });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", {
        expression: "Boolean(window.__GAME_READY__ && window.__PERF_STATS__)",
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(300);
    }

    assert(rAyah.state.players.size === 4, `Harus ada 4 pemain serentak di room, dapat: ${rAyah.state.players.size}`);
    console.log("  -> 4 Pemain Serentak (Ayah, Ibu, Anak, Kakak) terhubung LULUS!");

    // Arrange all 4 heroes visibly in Area 1 Courtyard!
    rAyah.send("debug_combat", { action: "teleport", x: -3.0, y: 0.15, z: 20.4 });
    rIbu.send("debug_combat", { action: "teleport", x: -1.0, y: 0.15, z: 21.0 });
    rKakak.send("debug_combat", { action: "teleport", x: 3.0, y: 0.15, z: 20.4 });
    await send("Runtime.evaluate", {
      expression: `window.__ROOM__.send("debug_combat", { action: "teleport", x: 1.0, y: 0.15, z: 21.0 });`,
    });
    await sleep(1600);

    const perfA1 = (
      await send("Runtime.evaluate", {
        expression: "window.__PERF_STATS__",
        returnByValue: true,
      })
    ).result.value;
    console.log("  -> Perf Stats Area 1 (HP 844x390):", JSON.stringify(perfA1));

    assert(perfA1.qualityMode === "low" && perfA1.autoLowTriggered === true, "Mode Rendah otomatis harus aktif di ukuran HP!");
    assert(perfA1.instancedMeshes >= 6, `InstancedMesh harus aktif (>=6 batch), dapat ${perfA1.instancedMeshes}`);
    assert(perfA1.loadedAreas.includes(1) && !perfA1.loadedAreas.includes(5), "Area 5 tidak boleh dimuat sebelum pemain mendekat (muat per area)!");
    assert(perfA1.visibleAreas.includes(1) && !perfA1.visibleAreas.includes(5), "Area jauh harus ter-cull!");

    const shot1 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\langkah1_4pemain_hp.png",
      Buffer.from(shot1.data, "base64")
    );
    console.log("  -> Saved screenshots/langkah1_4pemain_hp.png");

    // 4. Move all 4 players to Area 5 (Singgasana Bos) -> verify on-demand streaming + Area 1 culling!
    rAyah.send("debug_combat", { action: "open_boss_door" });
    await sleep(200);
    rAyah.send("debug_combat", { action: "teleport", x: -3.0, y: 4.15, z: -47.2 });
    rIbu.send("debug_combat", { action: "teleport", x: -1.0, y: 4.15, z: -46.8 });
    rKakak.send("debug_combat", { action: "teleport", x: 3.0, y: 4.15, z: -47.2 });
    await send("Runtime.evaluate", {
      expression: `window.__ROOM__.send("debug_combat", { action: "teleport", x: 1.0, y: 4.15, z: -46.8 });`,
    });
    for (let i = 0; i < 30; i++) {
      const r = await send("Runtime.evaluate", {
        expression: "Boolean(window.__PERF_STATS__ && window.__PERF_STATS__.loadedAreas.includes(5))",
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(350);
    }
    await sleep(600);

    const perfA5 = (
      await send("Runtime.evaluate", {
        expression: "window.__PERF_STATS__",
        returnByValue: true,
      })
    ).result.value;
    console.log("  -> Perf Stats Area 5 (HP 844x390):", JSON.stringify(perfA5));

    assert(perfA5.loadedAreas.includes(5) && perfA5.visibleAreas.includes(5), "Area 5 harus termuat otomatis saat pemain masuk!");
    assert(!perfA5.visibleAreas.includes(1), "Area 1 harus di-cull (invisible) saat tim berada di Area 5!");
    assert(browserErrors.length === 0, `Tidak boleh ada browser console error: ${browserErrors.join("; ")}`);

    const shot2 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\langkah1_streaming_area5.png",
      Buffer.from(shot2.data, "base64")
    );
    console.log("  -> Saved screenshots/langkah1_streaming_area5.png");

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

  console.log("[Uji Langkah 1 — PERFORMA] SEMUA PENGUJIAN LULUS SEMPURNA!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
