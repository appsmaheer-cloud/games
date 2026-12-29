import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";
import {
  CORE_ROLES,
  HERO_ROSTER,
  ARMOR_SETS,
  MAX_LEVEL,
  getLevelInfoFromXp,
  getSkillTreeForRole,
} from "../public/shared/EquipmentCatalog.js";

const SERVER_HTTP = "http://127.0.0.1:2567";
const SERVER_WS = "ws://127.0.0.1:2567";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9255;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERT FAILED: " + msg);
}

async function run() {
  console.log("[Uji Langkah 5 — KOLEKSI] Memulai pengujian XP 1-30, Pohon Jurus (6/peran), Upgrade & Kosmetik Non-Stat...");

  // 1. Catalog verification
  const lv1 = getLevelInfoFromXp(0);
  const lv30 = getLevelInfoFromXp(999999);
  assert(lv1.level === 1 && lv30.level === MAX_LEVEL && MAX_LEVEL === 30, "Kurva Level 1-30 tidak valid");

  for (const role of CORE_ROLES) {
    const tree = getSkillTreeForRole(role);
    assert(tree.length === 6, `Pohon jurus ${role} harus 6, dapat ${tree.length}`);
    const rarities = new Set(HERO_ROSTER[role].weapons.map((w) => w.rarity));
    assert(rarities.has("biasa") && rarities.has("langka") && rarities.has("legendaris"), `Senjata ${role} harus punya Biasa/Langka/Legendaris`);
  }
  const armorRarities = new Set(Object.values(ARMOR_SETS).map((a) => a.rarity));
  assert(armorRarities.has("biasa") && armorRarities.has("langka") && armorRarities.has("legendaris"), "Zirah harus punya Biasa/Langka/Legendaris");
  console.log("  -> Katalog Level 1-30, 24 Jurus (6/peran), dan Senjata/Zirah Biasa-Langka-Legendaris LULUS!");

  // 2. 4-Player Real Colyseus Co-op Progression Test
  const roomCode = "KOLEKSI4P_" + Date.now().toString(36).slice(-4).toUpperCase();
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
    rm.onMessage("chat_msg", () => {});
  }

  await sleep(450);
  assert(rAyah.state.players.size === 4, `Harus ada 4 pemain serentak, dapat ${rAyah.state.players.size}`);

  // Ibu casts Heal -> awards Shared Family XP (+20 XP) + Light Shards (+8) + unlocks ach_revive & aura_kasih!
  rIbu.send("cast_heal");
  await sleep(450);

  const xpValues = rooms.map((rm) => rm.state.players.get(rm.sessionId)?.xp || 0);
  const lvValues = rooms.map((rm) => rm.state.players.get(rm.sessionId)?.level || 1);
  assert(xpValues[0] >= 20, `XP keluarga harus naik >= 20, dapat ${xpValues[0]}`);
  assert(new Set(xpValues).size === 1 && new Set(lvValues).size === 1, `XP & Level harus terbagi rata ke 4 pemain! xp=${xpValues}`);
  const cosmeticsAfterHeal = JSON.parse(rAyah.state.unlockedCosmeticsJson || "[]");
  assert(cosmeticsAfterHeal.includes("aura_kasih"), "Pencapaian menolong harus membuka kosmetik aura_kasih");
  console.log(`  -> XP Keluarga Dibagi Rata ke 4 Pemain (${xpValues[0]} XP, Lv.${lvValues[0]}) + Buka Kosmetik Pencapaian LULUS!`);

  // Ayah unlocks Tier 1 Skill (ayah_kokoh: +15 Max HP) using 1 Skill Point
  const hpBeforeSkill = rAyah.state.players.get(rAyah.sessionId).maxHp;
  rAyah.send("unlock_skill", { skillId: "ayah_kokoh" });
  await sleep(350);
  const pAyahAfterSkill = rAyah.state.players.get(rAyah.sessionId);
  const unlockedAyah = JSON.parse(pAyahAfterSkill.unlockedSkillsJson || "[]");
  assert(unlockedAyah.includes("ayah_kokoh"), "Jurus ayah_kokoh harus terbuka");
  assert(pAyahAfterSkill.maxHp === hpBeforeSkill + 15, `Max HP harus naik +15 (${hpBeforeSkill} -> ${pAyahAfterSkill.maxHp})`);
  console.log(`  -> Pohon Jurus Server-Authoritative (ayah_kokoh: HP ${hpBeforeSkill} -> ${pAyahAfterSkill.maxHp}) LULUS!`);

  // Ayah upgrades weapon & armor using Light Shards
  const shardsBefore = rAyah.state.lightShards;
  rAyah.send("upgrade_weapon", { weaponId: pAyahAfterSkill.weaponId });
  await sleep(300);
  rAyah.send("upgrade_armor", { armorId: pAyahAfterSkill.armorId });
  await sleep(300);
  const pAyahUp = rAyah.state.players.get(rAyah.sessionId);
  assert(pAyahUp.weaponUpgrade === 1 && pAyahUp.armorUpgrade === 1, "Upgrade senjata & zirah harus menjadi +1");
  assert(rAyah.state.lightShards < shardsBefore, "Serpihan Cahaya harus berkurang saat upgrade");
  assert(pAyahUp.maxHp === hpBeforeSkill + 15 + 10, `Upgrade Zirah +1 harus menambah +10 Max HP (${pAyahUp.maxHp})`);
  console.log(`  -> Upgrade Senjata +1 & Zirah +1 (HP -> ${pAyahUp.maxHp}, Serpihan ${shardsBefore} -> ${rAyah.state.lightShards}) LULUS!`);

  // Cosmetic non-stat verification: swap appearance + equip aura_kasih -> ZERO stat change!
  const hpBeforeCos = pAyahUp.maxHp;
  rAyah.send("change_appearance", { appearanceId: "ayah_panglima" });
  rAyah.send("equip_cosmetic", { cosmeticAuraId: "aura_kasih" });
  await sleep(350);
  const pAyahCos = rAyah.state.players.get(rAyah.sessionId);
  assert(pAyahCos.appearanceId === "ayah_panglima" && pAyahCos.cosmeticAuraId === "aura_kasih", "Kosmetik harus terpasang");
  assert(pAyahCos.maxHp === hpBeforeCos, "Kosmetik TIDAK BOLEH mengubah stat Max HP!");
  console.log("  -> Kosmetik Non-Stat (Ganti Tampilan + Aura, 0% Ubah Kekuatan) LULUS!");

  // 3. Visual UI + 3D Preview Verification via Chrome CDP on PC (1280x720) & Mobile Landscape (844x390)
  const userDataDir = `d:\\Mabar\\adventure-ayah-anak\\.tmp_chrome_l5_${Date.now()}`;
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

    const uiRoom = "UICOLEK" + Date.now().toString(36).slice(-3).toUpperCase();
    await send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 720,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await send("Page.navigate", {
      url: `${SERVER_HTTP}/?autojoin=${uiRoom}&role=ayah&name=Ayah&quality=low`,
    });
    for (let i = 0; i < 160; i++) {
      const r = await send("Runtime.evaluate", {
        expression: "Boolean(window.__GAME_READY__)",
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(300);
    }

    await send("Runtime.evaluate", { expression: 'window.__OPEN_COLLECTION__("inventory")' });
    await sleep(1600);
    const shotPc = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\langkah5_koleksi_inventaris_pc.png",
      Buffer.from(shotPc.data, "base64")
    );
    console.log("  -> Saved screenshots/langkah5_koleksi_inventaris_pc.png");

    // Switch to Mobile Landscape (844x390) & Pohon Jurus (6 Jurus) tab
    await send("Emulation.setDeviceMetricsOverride", {
      width: 844,
      height: 390,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await send("Runtime.evaluate", { expression: 'window.__OPEN_COLLECTION__("skills")' });
    await sleep(1200);
    const shotHp = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      "d:\\Mabar\\adventure-ayah-anak\\screenshots\\langkah5_pohon_jurus_hp.png",
      Buffer.from(shotHp.data, "base64")
    );
    console.log("  -> Saved screenshots/langkah5_pohon_jurus_hp.png");

    assert(browserErrors.length === 0, `Ada browser console error: ${browserErrors.join("; ")}`);
    ws.close();
  } finally {
    chrome.kill();
    for (const rm of rooms) await rm.leave();
    await sleep(400);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }

  console.log("[Uji Langkah 5 — KOLEKSI] SEMUA PENGUJIAN LULUS SEMPURNA!");
}

run().catch((err) => {
  console.error("[Uji Langkah 5 — KOLEKSI] GAGAL:", err);
  process.exit(1);
});
