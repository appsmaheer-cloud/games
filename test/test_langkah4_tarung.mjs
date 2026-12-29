import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9254;

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERTION FAILED: " + msg);
}

async function run() {
  console.log("[Uji Langkah 4 — TARUNG] Menguji balance 6-8 pukulan/12 kena, Tangkis, Gelombang 4-6-8 (maks 6) & Duel Keroyokan Bos...");

  const roomCode = "TARUNG4P";
  const c1 = new Client("ws://127.0.0.1:2567");
  const c2 = new Client("ws://127.0.0.1:2567");
  const c3 = new Client("ws://127.0.0.1:2567");
  const rAyah = await c1.joinOrCreate("temple", { roomCode, role: "ayah", name: "Ayah" });
  const rIbu = await c2.joinOrCreate("temple", { roomCode, role: "ibu", name: "Ibu" });
  const rKakak = await c3.joinOrCreate("temple", { roomCode, role: "kakak", name: "Kakak" });

  const events = [];
  rAyah.onMessage("combat_event", (ev) => events.push(ev));
  for (const r of [rAyah, rIbu, rKakak]) {
    r.onMessage("puzzle_notice", () => {});
    r.onMessage("chat_msg", () => {});
  }
  rIbu.onMessage("combat_event", () => {});
  rKakak.onMessage("combat_event", () => {});

  // 1. Verify Damage Balance:
  //    (a) Regular enemy takes ~6-8 player hits (112..136 HP vs ~16..24 dmg)
  //    (b) Player survives ~12 enemy hits (120..140 HP vs ~10 dmg)
  rAyah.send("debug_combat", { action: "clear_enemies" });
  await sleep(150);
  rAyah.send("debug_combat", { action: "start_wave", wave: 1, zone: "courtyard" });
  await sleep(300);

  let sampleEnemy = null;
  rAyah.state.enemies.forEach((e) => {
    if (e.kind === "minion" && !sampleEnemy) sampleEnemy = e;
  });
  assert(sampleEnemy && sampleEnemy.maxHp >= 108 && sampleEnemy.maxHp <= 145, `HP musuh harus cocok 6-8 pukulan (~112-136), dapat ${sampleEnemy?.maxHp}`);
  // Count hits needed on player (Ayah 140 HP vs 10 dmg -> ~14-15 hits; Anak 112 HP vs 10 dmg -> ~12 hits)
  const ibuStartHp = rAyah.state.players.get(rIbu.sessionId).hp;
  rAyah.send("debug_combat", { action: "damage_player_test", targetId: rIbu.sessionId, dmg: 10 });
  await sleep(150);
  const ibuAfter1Hit = rAyah.state.players.get(rIbu.sessionId).hp;
  const dmgTaken = ibuStartHp - ibuAfter1Hit;
  const hitsToDown = Math.ceil(ibuStartHp / Math.max(1, dmgTaken));
  assert(hitsToDown >= 11 && hitsToDown <= 18, `Pemain harus tahan ~12 kena (${ibuStartHp} HP / ${dmgTaken} dmg = ${hitsToDown} kena)`);
  console.log(`  -> Balance Damage: Musuh ${sampleEnemy.maxHp} HP (6-8 pukulan), Pemain ${ibuStartHp} HP / ${dmgTaken} dmg (~${hitsToDown} kena) LULUS!`);

  // 2. Verify Tangkis (Block) reduces incoming damage by ~80% & emits block_hit!
  rAyah.send("input", { mx: 0, mz: 0, block: true });
  await sleep(150);
  const ayahHpBefore = rAyah.state.players.get(rAyah.sessionId).hp;
  rAyah.send("debug_combat", { action: "damage_player_test", targetId: rAyah.sessionId, dmg: 12 });
  await sleep(150);
  const ayahHpAfter = rAyah.state.players.get(rAyah.sessionId).hp;
  const blockedDmg = ayahHpBefore - ayahHpAfter;
  assert(blockedDmg <= 3, `Tangkis harus menahan ~80% serangan (<=3 dmg dari 12), dapat ${blockedDmg}`);
  assert(events.some((e) => e.type === "block_hit"), "Event block_hit harus terkirim saat menangkis");
  rAyah.send("input", { mx: 0, mz: 0, block: false });
  console.log(`  -> Mekanik Tangkis (Block): 12 dmg ditahan jadi ${blockedDmg} dmg + block_hit LULUS!`);

  // 3. Verify Wave 1 (4) -> Wave 2 (6) -> Wave 3 (8, MAX 6 ACTIVE!) -> Wave 4 (Duel Keroyokan Bos & Anak Buah!)
  assert(rAyah.state.wave === 1 && rAyah.state.waveTotal === 4 && rAyah.state.enemies.size === 4, "Gelombang 1 harus 4 musuh");

  rAyah.send("debug_combat", { action: "start_wave", wave: 2, zone: "courtyard" });
  await sleep(300);
  assert(rAyah.state.wave === 2 && rAyah.state.waveTotal === 6 && rAyah.state.enemies.size === 6, "Gelombang 2 harus 6 musuh");

  rAyah.send("debug_combat", { action: "start_wave", wave: 3, zone: "courtyard" });
  await sleep(300);
  assert(
    rAyah.state.wave === 3 && rAyah.state.waveTotal === 8 && rAyah.state.enemies.size <= 6,
    `Gelombang 3 harus total 8 tapi maks 6 aktif di arena (dapat ${rAyah.state.enemies.size})`
  );
  console.log(`  -> Gelombang 4-6-8 (Wave 3: total 8, aktif di arena = ${rAyah.state.enemies.size} <= 6) LULUS!`);

  // 4. Launch Mobile Chrome (844x390) as 4th Player (Anak) to capture:
  //    Shot 1: Wave 3 (6 simultaneous enemies) + Ayah Blocking (Tangkis!)
  //    Shot 2: Wave 4 Duel Keroyokan Bos & Anak Buah + Jurus Keluarga!
  const userDataDir = "d:\\Mabar\\adventure-ayah-anak\\screenshots\\.chrome_tmp_l4";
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
        expression: "Boolean(window.__GAME_READY__)",
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(300);
    }

    assert(rAyah.state.players.size === 4, "Harus ada 4 pemain serentak");

    // Shot 1: Wave 3 (6 simultaneous enemies) + Ayah holding Tangkis (Block)!
    rAyah.send("debug_combat", { action: "start_wave", wave: 3, zone: "courtyard" });
    rAyah.send("debug_combat", { action: "teleport", x: -1.8, y: 0.15, z: 20.0 });
    rIbu.send("debug_combat", { action: "teleport", x: -0.2, y: 0.15, z: 21.2 });
    rKakak.send("debug_combat", { action: "teleport", x: 2.2, y: 0.15, z: 20.6 });
    rAyah.send("input", { mx: 0, mz: 0, block: true });
    await send("Runtime.evaluate", {
      expression: `
        window.__ROOM__.send("debug_combat", { action: "teleport", x: 0.8, y: 0.15, z: 21.4 });
        window.__SET_CAMERA__(0.15, 0.42, 8.8);
      `,
    });
    await sleep(1400);

    const shot1 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\langkah4_gelombang_tangkis_hp.png",
      Buffer.from(shot1.data, "base64")
    );
    console.log("  -> Saved screenshots/langkah4_gelombang_tangkis_hp.png");

    // Shot 2: Wave 4 — DUEL KEROYOKAN BOS & ANAK BUAH + Jurus Keluarga!
    rAyah.send("input", { mx: 0, mz: 0, block: false });
    rAyah.send("debug_combat", { action: "start_wave", wave: 4, zone: "courtyard" });
    await sleep(350);
    assert(
      rAyah.state.puzzle.bossActive === true && rAyah.state.enemies.size >= 4 && rAyah.state.enemies.size <= 6,
      `Duel Bos & Anak Buah harus aktif (4..6 musuh termasuk Bos), dapat ${rAyah.state.enemies.size}`
    );

    rAyah.send("debug_combat", { action: "fill_energy" });
    await sleep(150);
    rAyah.send("input", { mx: 0, mz: 0, coop: true }); // Trigger Jurus Keluarga!
    await sleep(300);
    assert(events.some((e) => e.type === "coop_blast"), "Jurus Keluarga (coop_blast) harus aktif!");
    console.log("  -> Duel Keroyokan Bos & Anak Buah + Jurus Keluarga (coop_blast) LULUS!");

    await sleep(900);
    const shot2 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\langkah4_duel_keroyokan_bos_hp.png",
      Buffer.from(shot2.data, "base64")
    );
    console.log("  -> Saved screenshots/langkah4_duel_keroyokan_bos_hp.png");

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

  console.log("[Uji Langkah 4 — TARUNG] SEMUA PENGUJIAN LULUS SEMPURNA!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
