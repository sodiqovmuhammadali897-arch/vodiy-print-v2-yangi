// Offer photos (2026-11-29, the owner: «gift boxning rasmini joylaydigan
// qil, sifatini yo'qotmasdan, katta MB rasmlarni ham; Ctrl+V bilan ham»).
// The picture is kept byte for byte as uploaded — never recompressed — in
// PHOTO_DIR on the VPS (outside /opt/meta-webhook, so deploys never touch
// it), and served back by an id nobody can guess. The offer keeps only the
// link, so Firestore documents stay small.
//   POST /webhooks/photo        raw body = the image, Firebase token; → {url}
//   GET  /webhooks/photo/:id    the image (no extension: nginx serves
//                               *.jpg itself, so the id carries none)
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PHOTO_DIR = process.env.PHOTO_DIR || "/var/lib/vodiyprint/photos";
const PHOTO_MAX = 40 * 1024 * 1024;
const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/heic": "heic", "image/heif": "heif" };
const ID_RE = /^[a-f0-9]{24}$/;

// The image's real type from its first bytes (the header can lie).
function sniff(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.slice(0, 4).toString("ascii") === "RIFF" && buf.slice(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (buf.slice(0, 3).toString("ascii") === "GIF") return "image/gif";
  if (buf.slice(4, 8).toString("ascii") === "ftyp" && /^(heic|heix|mif1|msf1|heif)/.test(buf.slice(8, 12).toString("ascii"))) return "image/heic";
  return null;
}

// Offers (proposals/orders) and, since 2026-11-30, lead notes and tasks (leads).
const canUpload = (who) => Boolean(who && (who.role === "admin" || ['proposals', 'orders', 'leads'].some((k) => who.staff?.permissions?.[k]?.edit)));

// The auth helper loads firebase-admin, so it is required only when used.
const staffFromRequest = (db, req) => require("./auth").staffFromRequest(db, req);

function register(app, { dir = PHOTO_DIR, auth = staffFromRequest, db } = {}) {
  app.post("/webhooks/photo", async (req, res) => {
    const who = await auth(db, req);
    if (!canUpload(who)) return res.status(403).json({ error: "Ruxsat yo'q" });
    const size = Number(req.get("content-length") || 0);
    if (!size) return res.status(400).json({ error: "Rasm yo'q" });
    if (size > PHOTO_MAX) return res.status(413).json({ error: "Rasm 40 MB dan katta" });
    const chunks = [];
    let got = 0;
    let tooBig = false;
    req.on("data", (c) => {
      got += c.length;
      if (got > PHOTO_MAX) {
        tooBig = true;
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => {
      if (tooBig) return;
      const buf = Buffer.concat(chunks);
      const type = sniff(buf);
      if (!type) return res.status(415).json({ error: "Bu rasm emas (JPG, PNG, WEBP yoki HEIC kerak)" });
      try {
        fs.mkdirSync(dir, { recursive: true });
        const id = crypto.randomBytes(12).toString("hex");
        fs.writeFileSync(path.join(dir, id), buf);
        fs.writeFileSync(path.join(dir, `${id}.json`), JSON.stringify({ type, size: buf.length, by: who.email, at: new Date().toISOString(), name: decodeURIComponent(req.get("x-file-name") || "").slice(0, 120) }));
        res.json({ id, url: `/webhooks/photo/${id}`, type, size: buf.length });
      } catch (e) {
        res.status(500).json({ error: "Rasmni saqlab bo'lmadi" });
      }
    });
    req.on("error", () => !res.headersSent && res.status(400).json({ error: "Yuklash uzildi" }));
  });

  app.get("/webhooks/photo/:id", (req, res) => {
    const id = String(req.params.id || "");
    if (!ID_RE.test(id)) return res.sendStatus(404);
    const file = path.join(dir, id);
    if (!fs.existsSync(file)) return res.sendStatus(404);
    let type = "application/octet-stream";
    try {
      type = JSON.parse(fs.readFileSync(`${file}.json`, "utf8")).type || type;
    } catch {
      // keep the default
    }
    res.set("Content-Type", type);
    res.set("Cache-Control", "public, max-age=31536000, immutable");
    res.sendFile(file);
  });
}

module.exports = { register, sniff, canUpload, PHOTO_MAX, ID_RE };
