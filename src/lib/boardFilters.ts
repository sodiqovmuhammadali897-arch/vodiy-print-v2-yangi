import { needsTask, taskState, type CrmColumn } from "./crm";
import type { LeadTask } from "./types";

// Sotuv bo'limi → Jarayon, the calm amoCRM-like board (2026-11-28, the owner:
// «amoda tepada turgan bugungi zadacha, o'tib ketganlarni belgisa chiqadi»).
// The numbers in the top strip count LEADS, so pressing one shows exactly
// that many cards.
export type BoardFilter = "" | "today" | "late" | "notask" | "new" | "unclaimed";

// `owned` false = a new lead nobody has taken yet (no «Qabul qildim»). It is
// shown in «Yangi» so a seller can take it, but counts in none of the strip's
// numbers but «Qabul qilinmagan» (2026-12-08, the owner: «managerga faqat
// o'zining danniylarini ko'rsat … zadachasi qolmadimi, nol tursin, yangini
// qabul qilsa keyin chiqsin»). Its first task belongs to nobody yet, so the
// seller can't see it — it is not «zadachasiz».
export type BoardRow = {
  created_at: string;
  col: CrmColumn | null;
  next: Pick<LeadTask, "due_date" | "due_time"> | null;
  owned?: boolean;
};

const tashDay = (ms: number) => new Date(ms + 5 * 3600e3).toISOString().slice(0, 10);

export function rowFlags(r: BoardRow, now = Date.now()) {
  const st = r.next ? taskState(r.next, now) : null;
  const created = tashDay(Date.parse(r.created_at));
  return {
    today: st === "today",
    late: st === "late",
    notask: !r.next && needsTask(r.col),
    newToday: created === tashDay(now),
    newYesterday: created === tashDay(now - 86400000),
  };
}

export function passes(filter: BoardFilter, r: BoardRow, now = Date.now()): boolean {
  if (!filter) return true;
  if (filter === "unclaimed") return r.owned === false;
  if (r.owned === false) return false;
  const f = rowFlags(r, now);
  if (filter === "new") return f.newToday || f.newYesterday;
  return f[filter];
}

export function boardCounts(rows: BoardRow[], now = Date.now()) {
  const c = { today: 0, late: 0, notask: 0, newToday: 0, newYesterday: 0, unclaimed: 0 };
  for (const r of rows) {
    if (r.owned === false) {
      c.unclaimed++;
      continue;
    }
    const f = rowFlags(r, now);
    for (const k of ["today", "late", "notask", "newToday", "newYesterday"] as const) if (f[k]) c[k]++;
  }
  return c;
}

// A card's date: «Bugun 12:22», «Kecha 19:10», else «26.11» (this year) or «26.11.2025».
export function cardDate(iso: string, now = Date.now()): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const t = new Date(ms + 5 * 3600e3).toISOString();
  const day = t.slice(0, 10);
  const hm = t.slice(11, 16);
  if (day === tashDay(now)) return `Bugun ${hm}`;
  if (day === tashDay(now - 86400000)) return `Kecha ${hm}`;
  const dm = `${day.slice(8, 10)}.${day.slice(5, 7)}`;
  return day.slice(0, 4) === tashDay(now).slice(0, 4) ? dm : `${dm}.${day.slice(0, 4)}`;
}

// «25 daq oldin», «3 soat oldin», «2 kun oldin».
export function agoLabel(iso: string, now = Date.now()): string {
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (!Number.isFinite(min)) return "";
  if (min < 60) return `${min} daq oldin`;
  if (min < 1440) return `${Math.floor(min / 60)} soat oldin`;
  return `${Math.floor(min / 1440)} kun oldin`;
}
