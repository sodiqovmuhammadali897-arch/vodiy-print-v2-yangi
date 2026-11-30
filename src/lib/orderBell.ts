import type { Celebration } from "./celebrate";

// The bell in the top bar (2026-11-30, the owner: «qo'ng'iroqchani bossak
// bir kunlik hamma managerlarni zakazi ko'rinsin, animatsiya bilan
// qo'ng'iroqchadan chiqib, qaytib kirsin»). It reads `celebrations` — one
// row for every new real order (lib/celebrateService.ts), readable by all
// staff — so no order data beyond what the toast already shows.
export type BellRow = Celebration & { id: string };

const tashDay = (ms: number) => new Date(ms + 5 * 3600e3).toISOString().slice(0, 10);

// Where to start listening: Tashkent midnight, minus a few hours for
// computers whose clocks run behind.
export const bellSince = (now = Date.now()) => new Date(Date.parse(`${tashDay(now)}T00:00:00+05:00`) - 6 * 3600e3).toISOString();

// Today's orders (Tashkent day), newest first.
export function todayRows(rows: BellRow[], now = Date.now()): BellRow[] {
  const today = tashDay(now);
  return rows
    .filter((r) => {
      const ms = Date.parse(r.created_at);
      return Number.isFinite(ms) && tashDay(ms) === today;
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function bellSummary(rows: BellRow[]) {
  return { count: rows.length, total: rows.reduce((s, r) => s + (Number(r.total) || 0), 0) };
}

// The managers who took orders today, most orders first.
export function bellManagers(rows: BellRow[]): string[] {
  const n = new Map<string, number>();
  for (const r of rows) {
    const k = String(r.manager_name || "").trim();
    if (k) n.set(k, (n.get(k) || 0) + 1);
  }
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k);
}

// The red number: today's orders someone else saved that I haven't seen.
export function unseenCount(rows: BellRow[], seen: Set<string>, me: string): number {
  const mine = me.toLowerCase();
  return rows.filter((r) => !seen.has(r.id) && String(r.created_by_email || "").toLowerCase() !== mine).length;
}

// «12:41» in Tashkent time.
export const bellTime = (iso: string) => {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? new Date(ms + 5 * 3600e3).toISOString().slice(11, 16) : "";
};

// «3,6 mln», «850 ming», «12 500».
export function shortSum(n: number): string {
  const v = Number(n) || 0;
  if (v >= 1e6) return `${(Math.round(v / 1e5) / 10).toLocaleString("ru-RU").replace(".", ",")} mln`;
  if (v >= 1e3) return `${Math.round(v / 1e3)} ming`;
  return String(Math.round(v));
}
