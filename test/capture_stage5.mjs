import { Client } from "colyseus.js";
import { spawn } from "node:child_process";
import fs from "node:fs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9238;

async function main() {
  const userDataDir = "d:\\Mabar\\adventure-ayah-anak\\screenshots\\.chrome_tmp_stage5";
  fs.mkdirSync(userDataDir, { recursive: true });

  // Connect 2 co-op teammates (Ayah & Pemanah) for live 3-player room
  const c1 = new Client("ws://127.0.0.1:2567");
  const c2 = new Client("ws://127.0.0.1:2567");
  const rAyah = await c1.joinOrCreate("temple", {
    roomCode: "FOTOBOS5",
    role: "ayah",
    name: "Ayah Budi",
  });
  const rPemanah = await c2.joinOrCreate("temple", {
    roomCode: "FOTOBOS5",
    role: "pemanah",
    name: "Kakak Sari",
  });
  for (const r of [rAyah, rPemanah]) {
    r.onMessage("combat_event", () => {});
    r.onMessage("puzzle_notice", () => {});
    r.onMessage("chat_msg", () => {});
  }
  rAyah.send("debug_combat", { action: "clear_enemies" });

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

    const saveShot = async (filename) => {
      const shot = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(
        `d:\\Mabar\\adventure-ayah-anak\\screenshots\\${filename}`,
        Buffer.from(shot.data, "base64")
      );
      console.log("Saved", filename);
    };

    const onlyBoss = process.argv.includes("--only-boss");

    if (!onlyBoss) {
      // 1. Dedicated Email Login & Registration Screen (Daftar via Email tab highlighted)
      await send("Page.navigate", { url: "http://127.0.0.1:2567/" });
      for (let i = 0; i < 180; i++) {
        const r = await send("Runtime.evaluate", {
          expression: `Boolean(document.getElementById("btn-auth-submit") && !document.getElementById("btn-auth-submit").disabled)`,
          returnByValue: true,
        });
        if (r?.result?.value === true) break;
        await sleep(300);
      }
      await send("Runtime.evaluate", {
        expression: `
          document.getElementById("tab-register").click();
          document.getElementById("auth-name").value = "Ayah Budi";
          document.getElementById("auth-email").value = "ayah.budi@keluarga.id";
          document.getElementById("auth-password").value = "keluarga123";
        `,
      });
      await sleep(1200);
      await saveShot("tahap4_login_email.png");

      // 2. Direct 3D Character Selection Stage (3 Heroes on Sunlit Courtyard Pedestals!)
      await send("Page.navigate", { url: "http://127.0.0.1:2567/?charselect=1" });
      for (let i = 0; i < 90; i++) {
        const r = await send("Runtime.evaluate", {
          expression: "Boolean(window.__CHARSELECT_READY__)",
          returnByValue: true,
        });
        if (r?.result?.value === true) break;
        await sleep(300);
      }
      await sleep(1600);
      await saveShot("tahap4_pilih_karakter_3d.png");
    }

    // 3. Join 3-player game -> Open Full World Map (Z1-Z6) & 6-Chapter Long Mission Campaign Modal!
    await send("Page.navigate", {
      url: "http://127.0.0.1:2567/?autojoin=FOTOBOS5&role=anak&name=Raka&quality=high",
    });
    for (let i = 0; i < 180; i++) {
      const r = await send("Runtime.evaluate", {
        expression: "Boolean(window.__GAME_READY__)",
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(300);
    }
    rAyah.send("debug_combat", { action: "open_boss_door" });
    await sleep(600);
    if (!onlyBoss) {
      await send("Runtime.evaluate", {
        expression: `document.getElementById("btn-map").click();`,
      });
      await sleep(900);
      await saveShot("tahap4_peta_dan_misi.png");
      await send("Runtime.evaluate", {
        expression: `document.getElementById("btn-wm-close").click();`,
      });
    }

    // 4. Fast-Travel all 3 heroes deep inside Zona 6 Singgasana Bos to fight Panglima Kabut Kuno!
    await send("Runtime.evaluate", {
      expression: `
        window.__ROOM__.send("debug_combat", { action: "teleport", x: 0.0, y: 4.15, z: -46.8 });
      `,
    });
    rAyah.send("debug_combat", { action: "teleport", x: -2.3, y: 4.15, z: -47.6 });
    rPemanah.send("debug_combat", { action: "teleport", x: 2.3, y: 4.15, z: -47.4 });
    await sleep(600);
    // Damage boss slightly so HP bar shows active combat!
    rAyah.send("debug_combat", { action: "damage_boss", dmg: 95 });
    await sleep(2400);
    await saveShot("tahap5_boss_arena.png");

    if (onlyBoss) {
      ws.close();
      return;
    }

    // 5. Open /admin and sign in with standard admin / admin@123 while live 3-player Boss room is active!
    await send("Page.navigate", { url: "http://127.0.0.1:2567/admin" });
    await sleep(800);
    await send("Runtime.evaluate", {
      expression: `
        document.getElementById("adm-user").value = "admin";
        document.getElementById("adm-pass").value = "admin@123";
        document.querySelector("#login-form button[type='submit']").click();
      `,
    });
    for (let i = 0; i < 30; i++) {
      const r = await send("Runtime.evaluate", {
        expression: `Boolean(document.getElementById("dash-view") && !document.getElementById("dash-view").classList.contains("hidden"))`,
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
      await sleep(250);
    }
    await sleep(700);
    await saveShot("tahap4_admin_panel.png");

    ws.close();
  } finally {
    chrome.kill();
    await rAyah.leave();
    await rPemanah.leave();
    await sleep(400);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }

  console.log("STAGE5_SCREENSHOTS_DONE");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
