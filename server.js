import http from "node:http";
import fs from "node:fs";
import path from "node:path";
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

function sendFile(res, filePath) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": mime,
      "Content-Length": stat.size,
      "Cache-Control": ext === ".glb" || ext === ".hdr" ? "public, max-age=3600" : "no-cache",
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

function safeResolve(baseDir, relPath) {
  const full = path.resolve(baseDir, relPath.replace(/^\/+/, ""));
  if (!full.startsWith(path.resolve(baseDir))) return null;
  return full;
}

async function handleApi(req, res, pathname) {
  try {
    // --- PLAYER EMAIL AUTH & PROFILE ---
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
        });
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
    return sendJson(res, 200, { ok: true, game: "Adventure Ayah & Anak", stage: 5 });
  }

  if (pathname.startsWith("/api/")) {
    handleApi(req, res, pathname);
    return;
  }

  if (pathname === "/admin" || pathname === "/admin/") {
    return sendFile(res, path.join(PUBLIC_DIR, "admin.html"));
  }

  if (pathname === "/vendor/three.module.js" || pathname === "/vendor/three.core.js") {
    const file = safeResolve(THREE_BUILD_DIR, pathname.replace("/vendor/", ""));
    if (file) return sendFile(res, file);
  }
  if (pathname.startsWith("/vendor/jsm/")) {
    const file = safeResolve(THREE_JSM_DIR, pathname.replace("/vendor/jsm/", ""));
    if (file) return sendFile(res, file);
  }
  if (pathname === "/vendor/colyseus.js") {
    const file = safeResolve(COLYSEUS_DIST_DIR, "colyseus.js");
    if (file) return sendFile(res, file);
  }

  const target = pathname === "/" ? "/index.html" : pathname;
  const pubFile = safeResolve(PUBLIC_DIR, target);
  if (pubFile && fs.existsSync(pubFile) && fs.statSync(pubFile).isFile()) {
    return sendFile(res, pubFile);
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
