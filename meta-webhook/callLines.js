// Which Mois Zvonki lines reach the ERP (2026-12-11; the owner: «hozircha
// myzvonkidan faqat 3377 8855 yozuvlari yetarlik»; «1302 managerni shaxsiy
// nomeri, 1302 orqali kelgan suhbatlar ERGA emas»). A call.finish from any
// other line is dropped before anything is read or written: no lead, no
// task, no `calls` row, no missed-call alert, nothing in the stats.
// The list is crm_settings/main.call_lines (last 4 digits of the employee's
// line, Sotuv bo'limi → Sozlamalar); missing = DEFAULT_LINES, an empty list =
// every line. A call that names no line is kept (it can't be told apart).
// Dropped calls are only counted: crm_meta/call_lines_skipped.days.{day}.{last4}.
const DEFAULT_LINES = ["3377", "8855"];

const digits = (s) => String(s || "").replace(/\D/g, "");

// Owner's typing → clean list of last-4-digit endings (unique, in order).
function cleanLines(list) {
  const out = [];
  for (const v of Array.isArray(list) ? list : []) {
    const d = digits(v).slice(-4);
    if (d.length === 4 && !out.includes(d)) out.push(d);
  }
  return out;
}

// lines: undefined → the default; [] → every line.
function lineAllowed(src, lines) {
  const list = lines === undefined || lines === null ? DEFAULT_LINES : cleanLines(lines);
  if (!list.length) return true;
  const d = digits(src);
  if (!d) return true;
  return list.some((l) => d.endsWith(l));
}

function create(db, { ttlMs = 2 * 60e3 } = {}) {
  let cache = null;
  let at = 0;
  const lines = async () => {
    if (cache !== null && Date.now() - at < ttlMs) return cache;
    try {
      const d = (await db.collection("crm_settings").doc("main").get()).data() || {};
      cache = Array.isArray(d.call_lines) ? d.call_lines : undefined;
    } catch {
      cache = cache === null ? undefined : cache;
    }
    at = Date.now();
    return cache;
  };
  return {
    allowed: async (src) => lineAllowed(src, await lines()),
    skip: async (src) => {
      const { FieldValue } = require("firebase-admin/firestore");
      const day = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
      const l4 = digits(src).slice(-4) || "none";
      await db.collection("crm_meta").doc("call_lines_skipped").set({ days: { [day]: { [l4]: FieldValue.increment(1) } }, updated_at: new Date().toISOString() }, { merge: true }).catch(() => undefined);
      return l4;
    },
  };
}

module.exports = { DEFAULT_LINES, cleanLines, lineAllowed, create };
