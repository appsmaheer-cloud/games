import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import colyseus from "colyseus";
import wsTransport from "@colyseus/ws-transport";
import { TempleRoom } from "./src/rooms/TempleRoom.js";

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
  ".hdr": "application/octet-stream",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".map": "application/json",
};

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

const httpServer = http.createServer((req, res) => {
  const urlObj = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = decodeURIComponent(urlObj.pathname);

  // Let Colyseus matchmake endpoints handle their own HTTP requests
  if (pathname.startsWith("/matchmake") || pathname.startsWith("/colyseus")) {
    return;
  }

  if (pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, game: "Adventure Ayah & Anak", stage: 1 }));
    return;
  }

  // Serve vendor ES modules and Colyseus browser bundle offline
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

  // Static files from public/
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

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`[Adventure Ayah & Anak] Server Tahap 1 berjalan di http://localhost:${PORT}`);
});
