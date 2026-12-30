import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { getLevelInfoFromXp } from "../../public/shared/EquipmentCatalog.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, "..", "..", "data");
const BACKUP_DIR = path.join(DATA_DIR, "backups");
const DB_FILE = path.join(DATA_DIR, "game_db.json");

const ADMIN_USER = process.env.ADMIN_USER || "admin";
const ADMIN_PASS = process.env.ADMIN_PASSWORD || "admin@123";
const SECRET_FILE = path.join(DATA_DIR, ".token_secret");

function resolvePersistentSecret() {
  if (process.env.TOKEN_SECRET) return process.env.TOKEN_SECRET;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(SECRET_FILE)) {
      const saved = fs.readFileSync(SECRET_FILE, "utf8").trim();
      if (saved.length >= 32) return saved;
    }
    const generated = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(SECRET_FILE, generated, { encoding: "utf8", mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString("hex");
  }
}

const TOKEN_SECRET = resolvePersistentSecret();

const DEFAULT_QUESTIONS = [
  {
    id: "q1",
    subject: "Sains & Alam",
    question: "Mengapa bayangan benda bisa terbentuk ketika terkena sinar obor atau matahari?",
    options: [
      "Karena cahaya merambat lurus dan terhalang benda tidak tembus cahaya",
      "Karena cahaya bisa berbelok memutari setiap batu",
      "Karena udara di sekitar batu berubah menjadi gelap",
      "Karena benda menyerap seluruh oksigen di ruangan",
    ],
    correctIndex: 0,
    explanation:
      "Cahaya merambat lurus! Saat terhalang benda gelap (opak), area di belakangnya tidak terkena sinar sehingga terbentuk bayangan.",
    attempts: 0,
    wrongCount: 0,
  },
  {
    id: "q2",
    subject: "Matematika Keluarga",
    question: "Ayah membawa 3 obor, Anak membawa 4 kristal, dan Pemanah membawa 5 anak panah. Jika dikumpulkan lalu dipakai 4 untuk membuka segel, berapa sisa perlengkapan tim?",
    options: ["6 perlengkapan", "8 perlengkapan", "9 perlengkapan", "7 perlengkapan"],
    correctIndex: 1,
    explanation: "Jumlah awal 3 + 4 + 5 = 12 perlengkapan. Dikurangi 4 untuk segel = 8 perlengkapan tersisa!",
    attempts: 0,
    wrongCount: 0,
  },
  {
    id: "q3",
    subject: "Sains Cermin",
    question: "Pada teka-teki cermin di Aula Pilar, jika sinar datang mengenai cermin datar dengan sudut 45 derajat, berapa sudut pantulnya?",
    options: ["90 derajat", "15 derajat", "45 derajat", "180 derajat"],
    correctIndex: 2,
    explanation:
      "Menurut Hukum Pemantulan Cahaya, sudut datang selalu sama besar dengan sudut pantul (45 derajat).",
    attempts: 0,
    wrongCount: 0,
  },
  {
    id: "q4",
    subject: "Pengetahuan Nusantara",
    question: "Candi bersejarah terbesar di Indonesia yang juga tersusun megah dari balok-balok batu vulkanik saling mengunci adalah...",
    options: ["Candi Borobudur", "Benteng Rotterdam", "Lawang Sewu", "Jam Gadang"],
    correctIndex: 0,
    explanation:
      "Candi Borobudur di Magelang dibangun dari jutaan balok batu andesit yang saling mengunci tanpa semen!",
    attempts: 0,
    wrongCount: 0,
  },
  {
    id: "q5",
    subject: "Logika & Kerja Sama",
    question: "Sebuah jembatan kuno mampu menahan beban maksimal 150 kg sekali lewat. Ayah beratnya 80 kg, Anak 40 kg, dan Balok Kristal 50 kg. Bagaimana cara paling aman menyeberang?",
    options: [
      "Ayah, Anak, dan Balok menyeberang sekaligus (170 kg)",
      "Ayah dan Anak menyeberang dulu (120 kg), lalu salah satu kembali menjemput Balok",
      "Ayah menggendong Balok dan Anak sekaligus",
      "Melompat bersama-sama di tengah jembatan",
    ],
    correctIndex: 1,
    explanation:
      "80 + 40 = 120 kg (di bawah batas 150 kg). Setelah sampai, Anak (40 kg) bisa kembali membawa Balok (40 + 50 = 90 kg) dengan aman!",
    attempts: 0,
    wrongCount: 0,
  },
  {
    id: "q6",
    subject: "Matematika Pola",
    question: "Perhatikan pola angka prasasti kuil: 3, 6, 12, 24, ... Berapakah angka segel berikutnya?",
    options: ["36", "48", "30", "42"],
    correctIndex: 1,
    explanation: "Setiap suku dikalikan 2 (3x2=6, 6x2=12, 12x2=24), sehingga angka berikutnya adalah 24 x 2 = 48!",
    attempts: 0,
    wrongCount: 0,
  },
];

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, origHash] = String(stored || "").split(":");
  if (!salt || !origHash) return false;
  const check = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(origHash, "hex"), Buffer.from(check, "hex"));
}

function signToken(payloadObj) {
  const data = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig = crypto.createHmac("sha256", TOKEN_SECRET).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", TOKEN_SECRET).update(data).digest("base64url");
  if (sig !== expected) return null;
  try {
    const obj = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (obj.exp && Date.now() > obj.exp) return null;
    return obj;
  } catch {
    return null;
  }
}

class GameStore {
  constructor() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    this.data = {
      users: {}, // legacy email users
      families: {}, // Langkah 6 (SIMPAN): familyCodeUpper -> { familyCode, familyName, pinHash, slots: {1,2,3}, createdAt, updatedAt }
      roomSaves: {}, // roomCode -> { chapter, ... }
      gameBalance: {
        xpMultiplier: 1.0,
        shardMultiplier: 1.0,
        enemyHpMult: 1.0,
        enemyDamageMult: 1.0,
        maxActiveEnemies: 6,
      },
      questions: DEFAULT_QUESTIONS,
    };
    this.load();
  }

  load() {
    if (!fs.existsSync(DB_FILE)) {
      this.save();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
      if (parsed && typeof parsed === "object") {
        this.data.users = parsed.users || {};
        this.data.families = parsed.families || {};
        this.data.roomSaves = parsed.roomSaves || {};
        this.data.gameBalance = {
          xpMultiplier: 1.0,
          shardMultiplier: 1.0,
          enemyHpMult: 1.0,
          enemyDamageMult: 1.0,
          maxActiveEnemies: 6,
          ...(parsed.gameBalance || {}),
        };
        this.data.questions =
          Array.isArray(parsed.questions) && parsed.questions.length > 0
            ? parsed.questions
            : DEFAULT_QUESTIONS;
      }
    } catch (err) {
      console.warn("DB load fallback:", err.message);
    }
  }

  save() {
    const tmp = DB_FILE + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), "utf8");
    fs.renameSync(tmp, DB_FILE);
  }

  // --- PLAYER EMAIL AUTHENTICATION ---
  registerUser({ email, password, name, preferredRole = "ayah" }) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error("Format email tidak valid (contoh: budi@keluarga.id)");
    }
    if (String(password || "").length < 4) {
      throw new Error("Password minimal 4 karakter");
    }
    if (this.data.users[cleanEmail]) {
      throw new Error("Email sudah terdaftar, silakan masuk (Login)");
    }
    const cleanName = String(name || cleanEmail.split("@")[0]).trim().slice(0, 18) || "Petualang";
    const user = {
      email: cleanEmail,
      name: cleanName,
      passwordHash: hashPassword(password),
      preferredRole: ["ayah", "ibu", "anak", "kakak"].includes(preferredRole)
        ? preferredRole
        : "ayah",
      preferredAppearance: "",
      preferredWeapon: "",
      preferredArmor: "zirah_kuil",
      preferredItem: "ramuan_cahaya",
      cosmeticAuraId: "aura_default",
      unlockedSkills: [],
      weaponUpgrades: {},
      armorUpgrades: {},
      lightShards: 40,
      achievements: ["ach_first_step"],
      unlockedCosmetics: ["aura_default"],
      level: 1,
      xp: 0,
      highestChapter: 1,
      bossesDefeated: 0,
      lastRoomCode: "KUIL01",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.data.users[cleanEmail] = user;
    this.save();
    return this.buildAuthResponse(user);
  }

  loginUser({ email, password }) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const user = this.data.users[cleanEmail];
    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new Error("Email atau password belum sesuai");
    }
    return this.buildAuthResponse(user);
  }

  getUserProfile(email) {
    const u = this.data.users[String(email || "").toLowerCase()];
    if (!u) return null;
    return this.sanitizeUser(u);
  }

  updateUserProgress(email, patch = {}) {
    const key = String(email || "").toLowerCase();
    const u = this.data.users[key];
    if (!u) return null;
    if (
      patch.preferredRole &&
      ["ayah", "ibu", "anak", "kakak"].includes(patch.preferredRole)
    ) {
      u.preferredRole = patch.preferredRole;
    }
    if (patch.preferredAppearance) u.preferredAppearance = String(patch.preferredAppearance).slice(0, 28);
    if (patch.preferredWeapon) u.preferredWeapon = String(patch.preferredWeapon).slice(0, 28);
    if (patch.preferredArmor) u.preferredArmor = String(patch.preferredArmor).slice(0, 28);
    if (patch.preferredItem) u.preferredItem = String(patch.preferredItem).slice(0, 28);
    if (patch.cosmeticAuraId) u.cosmeticAuraId = String(patch.cosmeticAuraId).slice(0, 28);
    if (Array.isArray(patch.unlockedSkills)) u.unlockedSkills = [...new Set(patch.unlockedSkills)];
    if (patch.weaponUpgrades && typeof patch.weaponUpgrades === "object") u.weaponUpgrades = { ...patch.weaponUpgrades };
    if (patch.armorUpgrades && typeof patch.armorUpgrades === "object") u.armorUpgrades = { ...patch.armorUpgrades };
    if (typeof patch.lightShards === "number") u.lightShards = Math.max(0, Math.floor(patch.lightShards));
    if (Array.isArray(patch.achievements)) u.achievements = [...new Set(patch.achievements)];
    if (Array.isArray(patch.unlockedCosmetics)) u.unlockedCosmetics = [...new Set(patch.unlockedCosmetics)];
    if (patch.name) u.name = String(patch.name).trim().slice(0, 18) || u.name;
    if (patch.lastRoomCode) u.lastRoomCode = String(patch.lastRoomCode).slice(0, 12);
    if (typeof patch.addXp === "number" && patch.addXp > 0) {
      u.xp = (u.xp || 0) + patch.addXp;
      u.level = getLevelInfoFromXp(u.xp).level;
    }
    if (typeof patch.setXp === "number" && patch.setXp >= 0) {
      u.xp = Math.max(u.xp || 0, Math.floor(patch.setXp));
      u.level = getLevelInfoFromXp(u.xp).level;
    }
    if (typeof patch.chapterReached === "number") {
      u.highestChapter = Math.max(u.highestChapter || 1, patch.chapterReached);
    }
    if (patch.bossDefeated) {
      u.bossesDefeated = (u.bossesDefeated || 0) + 1;
    }
    u.updatedAt = new Date().toISOString();
    this.save();
    return this.sanitizeUser(u);
  }

  sanitizeUser(u) {
    return {
      email: u.email,
      name: u.name,
      preferredRole: u.preferredRole,
      preferredAppearance: u.preferredAppearance || "",
      preferredWeapon: u.preferredWeapon || "",
      preferredArmor: u.preferredArmor || "zirah_kuil",
      preferredItem: u.preferredItem || "ramuan_cahaya",
      cosmeticAuraId: u.cosmeticAuraId || "aura_default",
      unlockedSkills: Array.isArray(u.unlockedSkills) ? u.unlockedSkills : [],
      weaponUpgrades: u.weaponUpgrades && typeof u.weaponUpgrades === "object" ? u.weaponUpgrades : {},
      armorUpgrades: u.armorUpgrades && typeof u.armorUpgrades === "object" ? u.armorUpgrades : {},
      lightShards: typeof u.lightShards === "number" ? u.lightShards : 40,
      achievements: Array.isArray(u.achievements) ? u.achievements : ["ach_first_step"],
      unlockedCosmetics: Array.isArray(u.unlockedCosmetics) ? u.unlockedCosmetics : ["aura_default"],
      level: u.level || 1,
      xp: u.xp || 0,
      highestChapter: u.highestChapter || 1,
      bossesDefeated: u.bossesDefeated || 0,
      lastRoomCode: u.lastRoomCode || "KUIL01",
    };
  }

  buildAuthResponse(u) {
    const token = signToken({
      kind: "player",
      email: u.email,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 14, // 14 days
    });
    return { token, user: this.sanitizeUser(u) };
  }

  // --- LANGKAH 6 (SIMPAN): KODE KELUARGA + PIN TER-HASH (TANPA EMAIL) + 3 SLOT + BACKUP ---
  normalizeFamilyCode(code) {
    return String(code || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, "")
      .slice(0, 16);
  }

  createDefaultSlot(slotId, chapter = 1) {
    const ch = Math.max(1, Math.min(6, Math.floor(Number(chapter) || 1)));
    return {
      slotId,
      label: `Slot ${slotId}`,
      chapter: ch,
      highestChapter: ch,
      familyLevel: 1,
      familyXp: 0,
      lightShards: 40,
      unlockedSkillsByRole: { ayah: [], ibu: [], anak: [], kakak: [] },
      weaponUpgrades: {},
      armorUpgrades: {},
      achievements: ["ach_first_step"],
      unlockedCosmetics: ["aura_default"],
      preferredAppearances: {},
      preferredWeapons: {},
      preferredArmors: {},
      preferredCosmeticAuras: {},
      puzzle: {
        chapter: ch,
        courtyardGateOpen: ch >= 2,
        leverLatched: ch >= 3,
        mirrorSolved: ch >= 3,
        bridgeSolved: ch >= 4,
        keypadSolved: ch >= 5,
        sealSolvedCount: ch >= 6 ? 2 : 0,
        bossDoorOpen: ch >= 6,
        bossDefeated: false,
      },
      savedVia: "Baru",
      updatedAt: new Date().toISOString(),
    };
  }

  registerFamily({ familyCode, pin, familyName = "" }) {
    const code = this.normalizeFamilyCode(familyCode);
    if (code.length < 3) {
      throw new Error("Kode Keluarga minimal 3 huruf/angka (contoh: KELUARGA01)");
    }
    const pinStr = String(pin || "").trim();
    if (pinStr.length < 4 || pinStr.length > 24) {
      throw new Error("Password / PIN minimal 4 karakter");
    }
    if (this.data.families[code]) {
      throw new Error("Kode Keluarga sudah terdaftar, silakan pilih Masuk.");
    }
    const cleanName = String(familyName || `Keluarga ${code}`).trim().slice(0, 24) || `Keluarga ${code}`;
    const fam = {
      familyCode: code,
      familyName: cleanName,
      pinHash: hashPassword(pinStr),
      slots: {
        "1": this.createDefaultSlot(1, 1),
        "2": null,
        "3": null,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.data.families[code] = fam;
    this.save();
    this.writeFamilyBackupFile(code);
    return this.buildFamilyAuthResponse(fam);
  }

  loginFamily({ familyCode, pin }) {
    const code = this.normalizeFamilyCode(familyCode);
    const fam = this.data.families[code];
    if (!fam || !verifyPassword(String(pin || "").trim(), fam.pinHash)) {
      throw new Error("Kode Keluarga atau PIN belum sesuai");
    }
    return this.buildFamilyAuthResponse(fam);
  }

  quickEnterFamily({ familyCode = "KUIL01", pin = "1234", familyName = "" }) {
    const code = this.normalizeFamilyCode(familyCode || "KUIL01") || "KUIL01";
    const pinStr = String(pin || "1234").trim() || "1234";
    if (code.length < 2) {
      throw new Error("Kode Keluarga minimal 2 huruf/angka (contoh: KUIL01)");
    }
    if (pinStr.length < 4 || pinStr.length > 24) {
      throw new Error("Kode PIN minimal 4 karakter (standar: 1234)");
    }
    const existing = this.data.families[code];
    if (existing) {
      if (!verifyPassword(pinStr, existing.pinHash)) {
        throw new Error("PIN salah untuk kode keluarga ini (standar baru: 1234)");
      }
      return this.buildFamilyAuthResponse(existing);
    }
    // Auto-create seamlessly on first login — zero separate register form needed!
    return this.registerFamily({ familyCode: code, pin: pinStr, familyName });
  }

  sanitizeFamily(fam) {
    if (!fam) return null;
    return {
      familyCode: fam.familyCode,
      familyName: fam.familyName,
      slots: {
        "1": fam.slots?.["1"] || null,
        "2": fam.slots?.["2"] || null,
        "3": fam.slots?.["3"] || null,
      },
      createdAt: fam.createdAt,
      updatedAt: fam.updatedAt,
    };
  }

  buildFamilyAuthResponse(fam) {
    const token = signToken({
      kind: "family",
      familyCode: fam.familyCode,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 30, // 30 days
    });
    return { token, family: this.sanitizeFamily(fam) };
  }

  getFamilyProfile(familyCode) {
    const code = this.normalizeFamilyCode(familyCode);
    const fam = this.data.families[code];
    return fam ? this.sanitizeFamily(fam) : null;
  }

  getFamilySlot(familyCode, slotId = 1) {
    const code = this.normalizeFamilyCode(familyCode);
    const key = ["1", "2", "3"].includes(String(slotId)) ? String(slotId) : "1";
    const fam = this.data.families[code];
    if (!fam) return null;
    return fam.slots?.[key] || null;
  }

  startNewFamilySlot(familyCode, slotId = 1, chapter = 1) {
    const code = this.normalizeFamilyCode(familyCode);
    const key = ["1", "2", "3"].includes(String(slotId)) ? String(slotId) : "1";
    const fam = this.data.families[code];
    if (!fam) throw new Error("Keluarga tidak ditemukan");
    if (fam.slots?.[key]) {
      this.writeFamilyBackupFile(code, `pre_reset_slot${key}`);
    }
    fam.slots = fam.slots || { "1": null, "2": null, "3": null };
    fam.slots[key] = this.createDefaultSlot(Number(key), chapter);
    fam.updatedAt = new Date().toISOString();
    this.save();
    this.writeFamilyBackupFile(code);
    return fam.slots[key];
  }

  saveFamilySlot(familyCode, slotId = 1, snapshot = {}, savedVia = "Otomatis") {
    const code = this.normalizeFamilyCode(familyCode);
    const key = ["1", "2", "3"].includes(String(slotId)) ? String(slotId) : "1";
    const fam = this.data.families[code];
    if (!fam) return null;
    fam.slots = fam.slots || { "1": null, "2": null, "3": null };
    const prev = fam.slots[key] || this.createDefaultSlot(Number(key), 1);
    const nextChapter = Math.max(1, Math.min(6, Number(snapshot.chapter || prev.chapter || 1)));
    const merged = {
      ...prev,
      ...snapshot,
      slotId: Number(key),
      chapter: nextChapter,
      highestChapter: Math.max(prev.highestChapter || 1, nextChapter, Number(snapshot.highestChapter || 1)),
      familyXp: Math.max(0, Number(snapshot.familyXp ?? prev.familyXp ?? 0)),
      familyLevel: getLevelInfoFromXp(snapshot.familyXp ?? prev.familyXp ?? 0).level,
      lightShards: Math.max(0, Number(snapshot.lightShards ?? prev.lightShards ?? 40)),
      unlockedSkillsByRole: {
        ...(prev.unlockedSkillsByRole || {}),
        ...(snapshot.unlockedSkillsByRole || {}),
      },
      weaponUpgrades: { ...(prev.weaponUpgrades || {}), ...(snapshot.weaponUpgrades || {}) },
      armorUpgrades: { ...(prev.armorUpgrades || {}), ...(snapshot.armorUpgrades || {}) },
      achievements: Array.from(new Set([...(prev.achievements || ["ach_first_step"]), ...(snapshot.achievements || [])])),
      unlockedCosmetics: Array.from(new Set([...(prev.unlockedCosmetics || ["aura_default"]), ...(snapshot.unlockedCosmetics || [])])),
      puzzle: { ...(prev.puzzle || {}), ...(snapshot.puzzle || {}), chapter: nextChapter },
      savedVia,
      updatedAt: new Date().toISOString(),
    };
    fam.slots[key] = merged;
    fam.updatedAt = merged.updatedAt;
    this.save();
    this.writeFamilyBackupFile(code);
    return merged;
  }

  writeFamilyBackupFile(familyCode, tag = "latest") {
    const code = this.normalizeFamilyCode(familyCode);
    const fam = this.data.families[code];
    if (!fam) return null;
    try {
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
      const payload = {
        format: "laskar-birrul-walidain-backup-v1",
        exportedAt: new Date().toISOString(),
        family: this.sanitizeFamily(fam),
      };
      const file = path.join(BACKUP_DIR, `${code}_${tag}.json`);
      fs.writeFileSync(file, JSON.stringify(payload, null, 2), "utf8");
      return file;
    } catch (err) {
      console.warn("Backup write warning:", err.message);
      return null;
    }
  }

  exportFamilyBackup(familyCode) {
    const code = this.normalizeFamilyCode(familyCode);
    const fam = this.data.families[code];
    if (!fam) throw new Error("Keluarga tidak ditemukan");
    this.writeFamilyBackupFile(code, "latest");
    return {
      format: "laskar-birrul-walidain-backup-v1",
      exportedAt: new Date().toISOString(),
      family: this.sanitizeFamily(fam),
    };
  }

  restoreFamilyBackup(familyCode, backupObj) {
    const code = this.normalizeFamilyCode(familyCode);
    const fam = this.data.families[code];
    if (!fam) throw new Error("Keluarga tidak ditemukan");
    const slots = backupObj?.family?.slots || backupObj?.slots;
    if (!slots || typeof slots !== "object") {
      throw new Error("Format file backup tidak valid");
    }
    this.writeFamilyBackupFile(code, "pre_restore");
    for (const k of ["1", "2", "3"]) {
      if (slots[k] && typeof slots[k] === "object") {
        fam.slots[k] = { ...this.createDefaultSlot(Number(k), 1), ...slots[k], slotId: Number(k) };
      }
    }
    fam.updatedAt = new Date().toISOString();
    this.save();
    this.writeFamilyBackupFile(code, "latest");
    return this.sanitizeFamily(fam);
  }

  // --- ROOM CAMPAIGN PROGRESS PERSISTENCE ---
  getRoomSave(roomCode) {
    return this.data.roomSaves[String(roomCode || "").toUpperCase()] || null;
  }

  saveRoomProgress(roomCode, stateSnapshot) {
    const key = String(roomCode || "").toUpperCase();
    if (!key) return;
    this.data.roomSaves[key] = {
      ...stateSnapshot,
      updatedAt: new Date().toISOString(),
    };
    this.save();
  }

  // --- ADMIN AUTH & QUESTION MANAGEMENT ---
  loginAdmin({ username, password }) {
    const u = String(username || "").trim().toLowerCase();
    const validUser = u === ADMIN_USER.toLowerCase() || u === "admin@kuil.local";
    if (!validUser || String(password || "") !== ADMIN_PASS) {
      throw new Error("Username atau password Admin salah");
    }
    const token = signToken({
      kind: "admin",
      username: ADMIN_USER,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });
    return { token, username: ADMIN_USER };
  }

  listQuestions() {
    return this.data.questions;
  }

  recordQuestionAttempt(questionId, isCorrect) {
    const q = this.data.questions.find((item) => item.id === questionId);
    if (!q) return null;
    q.attempts = (q.attempts || 0) + 1;
    if (!isCorrect) q.wrongCount = (q.wrongCount || 0) + 1;
    this.save();
    return q;
  }

  upsertQuestion(payload) {
    const question = String(payload?.question || "").trim();
    const subject = String(payload?.subject || "Umum").trim();
    const explanation = String(payload?.explanation || "").trim();
    const options = Array.isArray(payload?.options)
      ? payload.options.map((o) => String(o || "").trim()).filter(Boolean)
      : [];
    const correctIndex = Number(payload?.correctIndex) || 0;

    if (!question || options.length < 2) {
      throw new Error("Pertanyaan dan minimal 2 pilihan jawaban wajib diisi");
    }
    if (correctIndex < 0 || correctIndex >= options.length) {
      throw new Error("Indeks jawaban benar tidak valid");
    }

    if (payload.id) {
      const existing = this.data.questions.find((q) => q.id === payload.id);
      if (existing) {
        existing.subject = subject;
        existing.question = question;
        existing.options = options;
        existing.correctIndex = correctIndex;
        existing.explanation = explanation || "Jawaban tepat!";
        this.save();
        return existing;
      }
    }

    const created = {
      id: "q_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      subject,
      question,
      options,
      correctIndex,
      explanation: explanation || "Jawaban tepat!",
      attempts: 0,
      wrongCount: 0,
    };
    this.data.questions.push(created);
    this.save();
    return created;
  }

  deleteQuestion(id) {
    if (this.data.questions.length <= 2) {
      throw new Error("Minimal harus tersisa 2 soal segel di bank soal");
    }
    const idx = this.data.questions.findIndex((q) => q.id === id);
    if (idx === -1) throw new Error("Soal tidak ditemukan");
    this.data.questions.splice(idx, 1);
    this.save();
    return true;
  }

  getFrequentlyWrongQuestions() {
    return [...this.data.questions]
      .map((q) => ({
        ...q,
        errorRate: q.attempts > 0 ? Math.round((q.wrongCount / q.attempts) * 100) : 0,
      }))
      .sort((a, b) => b.wrongCount - a.wrongCount || b.errorRate - a.errorRate);
  }

  listPlayersSummary() {
    return Object.values(this.data.users).map((u) => this.sanitizeUser(u));
  }

  // --- LANGKAH 8 (ADMIN): GAME BALANCE, XP/BARANG REWARDS & FAMILY SAVES ---
  getGameBalance() {
    return {
      xpMultiplier: 1.0,
      shardMultiplier: 1.0,
      enemyHpMult: 1.0,
      enemyDamageMult: 1.0,
      maxActiveEnemies: 6,
      ...(this.data.gameBalance || {}),
    };
  }

  updateGameBalance(patch = {}) {
    const cur = this.getGameBalance();
    const clampNum = (v, min, max, fallback) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n * 100) / 100)) : fallback;
    };
    this.data.gameBalance = {
      xpMultiplier: clampNum(patch.xpMultiplier, 0.25, 5.0, cur.xpMultiplier),
      shardMultiplier: clampNum(patch.shardMultiplier, 0.25, 5.0, cur.shardMultiplier),
      enemyHpMult: clampNum(patch.enemyHpMult, 0.4, 3.0, cur.enemyHpMult),
      enemyDamageMult: clampNum(patch.enemyDamageMult, 0.4, 3.0, cur.enemyDamageMult),
      maxActiveEnemies: Math.round(clampNum(patch.maxActiveEnemies, 2, 8, cur.maxActiveEnemies)),
    };
    this.save();
    return this.data.gameBalance;
  }

  listFamiliesSummary() {
    return Object.values(this.data.families || {}).map((f) => this.sanitizeFamily(f));
  }

  adminGrantFamilyReward({ familyCode, slotId = 1, addXp = 0, addShards = 0, unlockCosmeticId = "" }) {
    const code = this.normalizeFamilyCode(familyCode);
    const fam = this.data.families[code];
    if (!fam) throw new Error(`Kode Keluarga "${code}" tidak ditemukan`);
    const key = ["1", "2", "3"].includes(String(slotId)) ? String(slotId) : "1";
    const slot = fam.slots?.[key] || this.createDefaultSlot(Number(key), 1);
    const nextXp = Math.max(0, (slot.familyXp || 0) + Math.max(0, Math.round(Number(addXp) || 0)));
    const nextShards = Math.max(0, (slot.lightShards ?? 40) + Math.max(0, Math.round(Number(addShards) || 0)));
    const nextCos = new Set(slot.unlockedCosmetics || ["aura_default"]);
    if (unlockCosmeticId) nextCos.add(String(unlockCosmeticId).trim());
    return this.saveFamilySlot(
      code,
      Number(key),
      {
        familyXp: nextXp,
        lightShards: nextShards,
        unlockedCosmetics: Array.from(nextCos),
      },
      "Hadiah Admin"
    );
  }
}

export const store = new GameStore();
