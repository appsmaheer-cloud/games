import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import colyseus from "colyseus";
import wsTransport from "@colyseus/ws-transport";
import { TempleRoom, getLiveRoomsSnapshot, closeLiveRoomById } from "./src/rooms/TempleRoom.js";
import { store, verifyToken } from "./src/data/Store.js";

const { Server } = colyseus;
const { WebSocketTransport } = wsTransport;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 2567);
const PUBLIC_DIR = path.join(__dirname, "public");
const THREE_BUILD_DIR = path.join(__dirname, "node_modules", "three", "build");
const THREE_JSM_DIR = path.join(__dirname, "node_modules", "three", "examples", "jsm");
const COLYSEUS_DIST_DIR = path.join(__dirname, "node_modules", "colyseus.js", "dist");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
  ".hdr": "application/octet-stream",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".map": "application/json",
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 256 * 1024) {
        reject(new Error("Payload terlalu besar"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("JSON tidak valid"));
      }
    });
    req.on("error", reject);
  });
}

function getBearerPayload(req, expectedKind = null) {
  const auth = String(req.headers.authorization || "");
  if (!auth.startsWith("Bearer ")) return null;
  const payload = verifyToken(auth.slice(7).trim());
  if (!payload) return null;
  if (expectedKind && payload.kind !== expectedKind) return null;
  return payload;
}

const COMPRESSIBLE_EXTS = new Set([
  ".html",
  ".js",
  ".mjs",
  ".css",
  ".json",
  ".svg",
  ".glb",
  ".gltf",
  ".bin",
  ".hdr",
]);

const IMMUTABLE_ASSET_EXTS = new Set([".glb", ".gltf", ".bin", ".hdr", ".png", ".jpg", ".jpeg", ".wasm"]);

// In-memory compressed asset cache (zero external npm packages; halves mobile 4G download size!)
const compressedCache = new Map();
const MAX_COMPRESSED_CACHE = 96;

function sendFile(req, res, filePath) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || "application/octet-stream";
    const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
    const cacheControl = IMMUTABLE_ASSET_EXTS.has(ext)
      ? "public, max-age=604800, stale-while-revalidate=86400"
      : "no-cache";

    if (req.headers["if-none-match"] === etag) {
      res.writeHead(304, {
        ETag: etag,
        "Cache-Control": cacheControl,
        Vary: "Accept-Encoding",
      });
      res.end();
      return;
    }

    const acceptEnc = String(req.headers["accept-encoding"] || "");
    const wantBr = COMPRESSIBLE_EXTS.has(ext) && stat.size > 1024 && acceptEnc.includes("br");
    const wantGzip = !wantBr && COMPRESSIBLE_EXTS.has(ext) && stat.size > 1024 && acceptEnc.includes("gzip");
    const enc = wantBr ? "br" : wantGzip ? "gzip" : null;

    if (!enc) {
      res.writeHead(200, {
        "Content-Type": mime,
        "Content-Length": stat.size,
        ETag: etag,
        "Cache-Control": cacheControl,
        "X-Content-Type-Options": "nosniff",
      });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    const cacheKey = `${filePath}|${stat.mtimeMs}|${enc}`;
    const cached = compressedCache.get(cacheKey);
    if (cached) {
      res.writeHead(200, {
        "Content-Type": mime,
        "Content-Encoding": enc,
        "Content-Length": cached.length,
        ETag: etag,
        Vary: "Accept-Encoding",
        "Cache-Control": cacheControl,
        "X-Content-Type-Options": "nosniff",
      });
      res.end(cached);
      return;
    }

    fs.readFile(filePath, (readErr, rawBuf) => {
      if (readErr) {
        res.writeHead(500);
        res.end("Read error");
        return;
      }
      const finish = (compErr, outBuf) => {
        if (compErr || !outBuf) {
          res.writeHead(200, {
            "Content-Type": mime,
            "Content-Length": rawBuf.length,
            ETag: etag,
            "Cache-Control": cacheControl,
          });
          res.end(rawBuf);
          return;
        }
        if (compressedCache.size >= MAX_COMPRESSED_CACHE) {
          const oldest = compressedCache.keys().next().value;
          if (oldest) compressedCache.delete(oldest);
        }
        compressedCache.set(cacheKey, outBuf);
        res.writeHead(200, {
          "Content-Type": mime,
          "Content-Encoding": enc,
          "Content-Length": outBuf.length,
          ETag: etag,
          Vary: "Accept-Encoding",
          "Cache-Control": cacheControl,
          "X-Content-Type-Options": "nosniff",
        });
        res.end(outBuf);
      };

      if (enc === "br") {
        zlib.brotliCompress(
          rawBuf,
          { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } },
          finish
        );
      } else {
        zlib.gzip(rawBuf, { level: 6 }, finish);
      }
    });
  });
}

function safeResolve(baseDir, relPath) {
  const full = path.resolve(baseDir, relPath.replace(/^\/+/, ""));
  if (!full.startsWith(path.resolve(baseDir))) return null;
  return full;
}

async function handleApi(req, res, pathname) {
  try {
    // --- LANGKAH 6 (SIMPAN): KODE KELUARGA + PIN TER-HASH (TANPA EMAIL) + 3 SLOT + BACKUP ---
    if (pathname === "/api/family/register" && req.method === "POST") {
      const body = await readJsonBody(req);
      const result = store.registerFamily(body);
      return sendJson(res, 200, { ok: true, ...result });
    }

    if (pathname === "/api/family/login" && req.method === "POST") {
      const body = await readJsonBody(req);
      const result = store.loginFamily(body);
      return sendJson(res, 200, { ok: true, ...result });
    }

    if (pathname === "/api/family/quick_enter" && req.method === "POST") {
      const body = await readJsonBody(req);
      const result = store.quickEnterFamily(body || {});
      return sendJson(res, 200, { ok: true, ...result });
    }

    if (pathname === "/api/family/me" && req.method === "GET") {
      const payload = getBearerPayload(req, "family");
      if (!payload) return sendJson(res, 401, { ok: false, error: "Sesi keluarga berakhir" });
      const family = store.getFamilyProfile(payload.familyCode);
      if (!family) return sendJson(res, 401, { ok: false, error: "Kode Keluarga tidak ditemukan" });
      return sendJson(res, 200, { ok: true, family });
    }

    if (pathname === "/api/family/slot/new" && req.method === "POST") {
      const payload = getBearerPayload(req, "family");
      if (!payload) return sendJson(res, 401, { ok: false, error: "Login keluarga diperlukan" });
      const body = await readJsonBody(req);
      const slot = store.startNewFamilySlot(payload.familyCode, body?.slotId || 1, body?.chapter || 1);
      const family = store.getFamilyProfile(payload.familyCode);
      return sendJson(res, 200, { ok: true, slot, family });
    }

    if (pathname === "/api/family/backup" && req.method === "GET") {
      const payload = getBearerPayload(req, "family");
      if (!payload) return sendJson(res, 401, { ok: false, error: "Login keluarga diperlukan" });
      const backup = store.exportFamilyBackup(payload.familyCode);
      return sendJson(res, 200, { ok: true, backup });
    }

    if (pathname === "/api/family/backup/restore" && req.method === "POST") {
      const payload = getBearerPayload(req, "family");
      if (!payload) return sendJson(res, 401, { ok: false, error: "Login keluarga diperlukan" });
      const body = await readJsonBody(req);
      const family = store.restoreFamilyBackup(payload.familyCode, body?.backup || body);
      return sendJson(res, 200, { ok: true, family });
    }

    // --- LEGACY PLAYER EMAIL AUTH & PROFILE (backward compatibility) ---
    if (pathname === "/api/auth/register" && req.method === "POST") {
      const body = await readJsonBody(req);
      const result = store.registerUser(body);
      return sendJson(res, 200, { ok: true, ...result });
    }

    if (pathname === "/api/auth/login" && req.method === "POST") {
      const body = await readJsonBody(req);
      const result = store.loginUser(body);
      return sendJson(res, 200, { ok: true, ...result });
    }

    if (pathname === "/api/auth/me" && req.method === "GET") {
      const payload = getBearerPayload(req, "player");
      if (!payload) return sendJson(res, 401, { ok: false, error: "Sesi berakhir" });
      const user = store.getUserProfile(payload.email);
      if (!user) return sendJson(res, 401, { ok: false, error: "Akun tidak ditemukan" });
      const roomSave = store.getRoomSave(user.lastRoomCode || "KUIL01");
      return sendJson(res, 200, { ok: true, user, roomSave });
    }

    if (pathname === "/api/rooms" && req.method === "GET") {
      return sendJson(res, 200, { ok: true, rooms: getLiveRoomsSnapshot() });
    }

    // --- ADMIN PANEL ENDPOINTS (admin / admin@123) ---
    if (pathname === "/api/admin/login" && req.method === "POST") {
      const body = await readJsonBody(req);
      const result = store.loginAdmin(body);
      return sendJson(res, 200, { ok: true, ...result });
    }

    if (pathname.startsWith("/api/admin/")) {
      const admin = getBearerPayload(req, "admin");
      if (!admin) return sendJson(res, 401, { ok: false, error: "Login Admin diperlukan" });

      if (pathname === "/api/admin/dashboard" && req.method === "GET") {
        return sendJson(res, 200, {
          ok: true,
          rooms: getLiveRoomsSnapshot(),
          questions: store.listQuestions(),
          wrongLeaderboard: store.getFrequentlyWrongQuestions(),
          players: store.listPlayersSummary(),
          families: store.listFamiliesSummary(),
          balance: store.getGameBalance(),
        });
      }

      if (pathname === "/api/admin/balance" && req.method === "POST") {
        const body = await readJsonBody(req);
        const balance = store.updateGameBalance(body);
        return sendJson(res, 200, { ok: true, balance });
      }

      if (pathname === "/api/admin/families/grant" && req.method === "POST") {
        const body = await readJsonBody(req);
        const slot = store.adminGrantFamilyReward(body);
        return sendJson(res, 200, { ok: true, slot, families: store.listFamiliesSummary() });
      }

      if (pathname === "/api/admin/families/backup" && req.method === "POST") {
        const body = await readJsonBody(req);
        const backup = store.exportFamilyBackup(body?.familyCode);
        return sendJson(res, 200, { ok: true, backup });
      }

      if (pathname === "/api/admin/questions" && req.method === "POST") {
        const body = await readJsonBody(req);
        const saved = store.upsertQuestion(body);
        return sendJson(res, 200, { ok: true, question: saved });
      }

      if (pathname.startsWith("/api/admin/questions/") && req.method === "DELETE") {
        const qId = pathname.split("/").pop();
        store.deleteQuestion(qId);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname.startsWith("/api/admin/rooms/") && pathname.endsWith("/close") && req.method === "POST") {
        const parts = pathname.split("/");
        const roomId = parts[parts.length - 2];
        const closed = await closeLiveRoomById(roomId);
        return sendJson(res, 200, { ok: true, closed });
      }
    }

    return sendJson(res, 404, { ok: false, error: "Endpoint tidak ditemukan" });
  } catch (err) {
    return sendJson(res, 400, { ok: false, error: err.message || "Permintaan gagal" });
  }
}

const httpServer = http.createServer((req, res) => {
  const urlObj = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = decodeURIComponent(urlObj.pathname);

  if (pathname.startsWith("/matchmake") || pathname.startsWith("/colyseus")) {
    return;
  }

  if (pathname === "/health") {
    return sendJson(res, 200, { ok: true, game: "Laskar Birrul Walidain", stage: 9 });
  }

  if (pathname.startsWith("/api/")) {
    handleApi(req, res, pathname);
    return;
  }

  if (pathname === "/admin" || pathname === "/admin/") {
    return sendFile(req, res, path.join(PUBLIC_DIR, "admin.html"));
  }

  if (pathname === "/vendor/three.module.js" || pathname === "/vendor/three.core.js") {
    const file = safeResolve(THREE_BUILD_DIR, pathname.replace("/vendor/", ""));
    if (file) return sendFile(req, res, file);
  }
  if (pathname.startsWith("/vendor/jsm/")) {
    const file = safeResolve(THREE_JSM_DIR, pathname.replace("/vendor/jsm/", ""));
    if (file) return sendFile(req, res, file);
  }
  if (pathname === "/vendor/colyseus.js") {
    const file = safeResolve(COLYSEUS_DIST_DIR, "colyseus.js");
    if (file) return sendFile(req, res, file);
  }

  const target = pathname === "/" ? "/index.html" : pathname;
  const pubFile = safeResolve(PUBLIC_DIR, target);
  if (pubFile && fs.existsSync(pubFile) && fs.statSync(pubFile).isFile()) {
    return sendFile(req, res, pubFile);
  }

  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not Found");
});

const gameServer = new Server({
  transport: new WebSocketTransport({
    server: httpServer,
  }),
});

gameServer.define("temple", TempleRoom).filterBy(["roomCode"]);

const HOST = process.env.HOST || "0.0.0.0";
httpServer.listen(PORT, HOST, () => {
  console.log(`[Adventure Ayah & Anak] Server berjalan di http://${HOST}:${PORT} (Admin: /admin)`);
});

function shutdownGracefully(signal) {
  console.log(`[Adventure Ayah & Anak] Menerima ${signal}, menutup server dengan aman...`);
  gameServer.gracefullyShutdown(false).finally(() => {
    httpServer.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  });
}
process.on("SIGTERM", () => shutdownGracefully("SIGTERM"));
process.on("SIGINT", () => shutdownGracefully("SIGINT"));
