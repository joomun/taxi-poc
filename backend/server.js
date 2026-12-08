// Syena Winds Company Ltd – catalog API
// Zero dependencies: needs only Node.js 18+.
//
//   ADMIN_PASSWORD=change-me node server.js
//
// Environment variables (see .env.example):
//   PORT             default 8787
//   ADMIN_PASSWORD   required: password for the admin page
//   TOKEN_SECRET     optional: secret used to sign admin sessions (random on each start if empty)
//   ALLOWED_ORIGINS  comma-separated list of sites allowed to call the API, e.g. https://adish-tours.vercel.app
//   SERVE_FRONTEND   "1" (default) also serves ../frontend, handy for local testing
//   DATA_DIR         default ./data

"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

loadDotEnv(path.join(__dirname, ".env"));

const PORT = Number(process.env.PORT || 8787);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const TOKEN_SECRET = process.env.TOKEN_SECRET || crypto.randomBytes(32).toString("hex");
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
const SERVE_FRONTEND = (process.env.SERVE_FRONTEND ?? "1") === "1";
const DATA_DIR = path.resolve(__dirname, process.env.DATA_DIR || "data");
const DB_FILE = path.join(DATA_DIR, "db.json");
const SEED_FILE = path.join(__dirname, "data", "seed.json");
const BACKUP_DIR = path.join(DATA_DIR, "backups");
const FRONTEND_DIR = path.resolve(__dirname, "..", "frontend");
const SESSION_HOURS = 12;
const MAX_BODY = 512 * 1024;

if (!ADMIN_PASSWORD) {
  console.error("ADMIN_PASSWORD is not set. Create backend/.env (see .env.example) or set it in the environment.");
  process.exit(1);
}

// ---------- storage ----------
fs.mkdirSync(BACKUP_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) fs.copyFileSync(SEED_FILE, DB_FILE);

function readCatalog() {
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function writeCatalog(catalog) {
  // keep a copy of the previous version, then write atomically
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  fs.copyFileSync(DB_FILE, path.join(BACKUP_DIR, `db-${stamp}.json`));
  pruneBackups(30);
  const tmp = DB_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(catalog, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

function pruneBackups(keep) {
  const files = fs.readdirSync(BACKUP_DIR).filter(f => f.endsWith(".json")).sort();
  for (const f of files.slice(0, Math.max(0, files.length - keep))) fs.unlinkSync(path.join(BACKUP_DIR, f));
}

// ---------- validation ----------
const isText = (v, max = 300) => typeof v === "string" && v.trim().length > 0 && v.length <= max;
const isOptText = (v, max = 600) => v === undefined || v === null || (typeof v === "string" && v.length <= max);
const isPrice = v => Number.isFinite(v) && v >= 0 && v <= 10_000_000;
const isCount = v => Number.isInteger(v) && v > 0 && v <= 100;
const isList = (v, max = 30) => Array.isArray(v) && v.length <= max && v.every(s => isText(s, 300));

function validateCatalog(c) {
  const errors = [];
  if (!c || typeof c !== "object") return ["Body must be a JSON object."];
  const b = c.business || {};
  if (!isText(b.name, 120)) errors.push("Business name is required.");
  if (!/^\d{7,15}$/.test(String(b.whatsapp || ""))) errors.push("WhatsApp number must be digits only, with country code (e.g. 23052578477).");

  if (!Array.isArray(c.transfers) || c.transfers.length > 200) errors.push("transfers must be a list.");
  else c.transfers.forEach((t, i) => {
    const n = `Transfer ${i + 1}`;
    if (!isText(t.id, 80)) errors.push(`${n}: id missing.`);
    if (!isText(t.from, 80) || !isText(t.to, 80)) errors.push(`${n}: "from" and "to" are required.`);
    if (!isPrice(t.oneWay)) errors.push(`${n}: one-way price must be a number of 0 or more.`);
    if (!isPrice(t.return)) errors.push(`${n}: return price must be a number of 0 or more.`);
    if (t.durationMin !== undefined && t.durationMin !== null && !isPrice(t.durationMin)) errors.push(`${n}: duration must be a number.`);
    if (!isCount(t.maxPax)) errors.push(`${n}: max passengers must be a whole number above 0.`);
  });

  if (!Array.isArray(c.extras) || c.extras.length > 50) errors.push("extras must be a list.");
  else c.extras.forEach((e, i) => {
    if (!isText(e.id, 80) || !isText(e.name, 120)) errors.push(`Extra ${i + 1}: name is required.`);
    if (!isPrice(e.price)) errors.push(`Extra ${i + 1}: price must be a number of 0 or more.`);
    if (!isOptText(e.unit, 60)) errors.push(`Extra ${i + 1}: unit is too long.`);
  });

  if (!Array.isArray(c.tours) || c.tours.length > 100) errors.push("tours must be a list.");
  else c.tours.forEach((t, i) => {
    const n = `Tour ${i + 1}`;
    if (!isText(t.id, 80) || !isText(t.name, 150)) errors.push(`${n}: name is required.`);
    if (!isPrice(t.pricePerCar)) errors.push(`${n}: price per car must be a number of 0 or more.`);
    if (!isPrice(t.extraHourPrice)) errors.push(`${n}: extra hour price must be a number of 0 or more.`);
    if (!isPrice(t.durationHours)) errors.push(`${n}: duration must be a number.`);
    if (!isCount(t.maxPax)) errors.push(`${n}: max passengers must be a whole number above 0.`);
    if (typeof t.active !== "boolean") errors.push(`${n}: active must be true or false.`);
    if (!isOptText(t.theme, 30)) errors.push(`${n}: theme is too long.`);
    if (!isOptText(t.imageCredit, 120)) errors.push(`${n}: photo credit is too long.`);
    if (!isOptText(t.image, 500) || (t.image && !/^(https:\/\/|images\/)[^\s"'<>]+$/i.test(t.image))) errors.push(`${n}: photo must be an https:// link or a file in images/ (e.g. images/north-tour.jpg).`);
    if (!Array.isArray(t.stops) || !t.stops.every(s => isText(s, 300))) errors.push(`${n}: stops must be a list of text.`);
    if (t.package) {
      if (!isPrice(t.package.pricePerPax)) errors.push(`${n}: package price per person must be a number.`);
      if (!isList(t.package.includes)) errors.push(`${n}: package "includes" must be a list of text.`);
      if (!isOptText(t.package.bring) || !isOptText(t.package.notIncluded)) errors.push(`${n}: package text is too long.`);
    }
  });
  return errors;
}

// ---------- admin sessions (signed tokens, no database needed) ----------
function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = crypto.createHmac("sha256", TOKEN_SECRET).update(body).digest("base64url");
  return `${body}.${mac}`;
}

function verify(token) {
  if (typeof token !== "string" || !token.includes(".")) return null;
  const [body, mac] = token.split(".");
  const expected = crypto.createHmac("sha256", TOKEN_SECRET).update(body).digest("base64url");
  const a = Buffer.from(mac || ""), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    return payload.exp > Date.now() ? payload : null;
  } catch { return null; }
}

function passwordMatches(input) {
  const a = crypto.createHash("sha256").update(String(input)).digest();
  const b = crypto.createHash("sha256").update(ADMIN_PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}

// simple brute-force protection: 5 failed logins per IP per 15 minutes
const failures = new Map();
function tooManyFailures(ip) {
  const now = Date.now();
  const list = (failures.get(ip) || []).filter(t => now - t < 15 * 60 * 1000);
  failures.set(ip, list);
  return list.length >= 5;
}

// ---------- http helpers ----------
function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && (ALLOWED_ORIGINS.includes(origin) || ALLOWED_ORIGINS.includes("*"))) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
    res.setHeader("Access-Control-Max-Age", "86400");
  }
}

function send(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", c => {
      size += c.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error("Body too large"), { status: 413 })); req.destroy(); }
      else chunks.push(c);
    });
    req.on("end", () => {
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {}); }
      catch { reject(Object.assign(new Error("Invalid JSON"), { status: 400 })); }
    });
    req.on("error", reject);
  });
}

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".webp": "image/webp" };

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel.endsWith("/")) rel += "index.html";
  if (!path.extname(rel) && fs.existsSync(path.join(FRONTEND_DIR, rel + ".html"))) rel += ".html";
  const file = path.resolve(FRONTEND_DIR, "." + rel);
  if (!file.startsWith(FRONTEND_DIR + path.sep)) return send(res, 403, { error: "Forbidden" });
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, { error: "Not found" });
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    res.end(buf);
  });
}

// ---------- routes ----------
const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  cors(req, res);
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }

  try {
    if (pathname === "/api/health" && req.method === "GET") {
      return send(res, 200, { ok: true, time: new Date().toISOString() });
    }

    if (pathname === "/api/catalog" && req.method === "GET") {
      const c = readCatalog();
      c.tours = c.tours.filter(t => t.active);
      return send(res, 200, c);
    }

    if (pathname === "/api/admin/login" && req.method === "POST") {
      const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
      if (tooManyFailures(ip)) return send(res, 429, { error: "Too many attempts. Try again in 15 minutes." });
      const { password } = await readBody(req);
      if (!password || !passwordMatches(password)) {
        failures.get(ip).push(Date.now());
        return send(res, 401, { error: "Wrong password." });
      }
      failures.delete(ip);
      const exp = Date.now() + SESSION_HOURS * 3600 * 1000;
      return send(res, 200, { token: sign({ role: "admin", exp }), expiresAt: new Date(exp).toISOString() });
    }

    if (pathname.startsWith("/api/admin/")) {
      const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
      if (!verify(token)) return send(res, 401, { error: "Please log in again." });

      if (pathname === "/api/admin/catalog" && req.method === "GET") return send(res, 200, readCatalog());

      if (pathname === "/api/admin/catalog" && req.method === "PUT") {
        const incoming = await readBody(req);
        const errors = validateCatalog(incoming);
        if (errors.length) return send(res, 422, { error: "Some values need fixing.", details: errors });
        incoming.updatedAt = new Date().toISOString();
        writeCatalog(incoming);
        return send(res, 200, { ok: true, updatedAt: incoming.updatedAt });
      }
    }

    if (pathname.startsWith("/api/")) return send(res, 404, { error: "Not found" });
    if (SERVE_FRONTEND && req.method === "GET") return serveStatic(req, res, pathname);
    return send(res, 404, { error: "Not found" });
  } catch (err) {
    if (!err.status) console.error(err);
    return send(res, err.status || 500, { error: err.status ? err.message : "Server error" });
  }
});

server.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
  if (SERVE_FRONTEND) console.log(`Site: http://localhost:${PORT}/   Admin: http://localhost:${PORT}/admin`);
  if (!ALLOWED_ORIGINS.length) console.log("ALLOWED_ORIGINS is empty: only same-origin requests will work.");
});

// ---------- tiny .env loader ----------
function loadDotEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
