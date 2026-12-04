// The KPI card's «Vazifalar nega …%?» (2026-12-04, the owner: «nega
// vazifalar pastga tushganini aniq ko'rib turaylik … sababi yozilsin,
// kunligi»). Reads what meta-webhook/erpTasks.js writes on erp_tasks:
// late_list (each late task and why) and by_day.

export type LateReason = "open" | "late_done" | "moved";
export type LateRow = {
  id: string;
  lead_id: string;
  lead: string;
  type: string;
  due_date: string;
  due_time: string;
  reason: LateReason;
  at: string;
  done_at: string | null;
  late_min: number | null;
};
export type DayCount = { due: number; late: number };

export const REASONS: { key: LateReason; label: string }[] = [
  { key: "open", label: "Bajarilmay qolgan" },
  { key: "late_done", label: "Kech bajarilgan" },
  { key: "moved", label: "Boshqa kunga surilgan" },
];

// How many tasks in a row done on time bring the % back to the threshold.
export function onTimeToReach(due: number, onTime: number, threshold: number): number {
  if (!due || threshold >= 100) return 0;
  if ((onTime / due) * 100 >= threshold) return 0;
  return Math.ceil((threshold * due - 100 * onTime) / (100 - threshold));
}

export const reasonCounts = (rows: LateRow[]) => {
  const n: Record<LateReason, number> = { open: 0, late_done: 0, moved: 0 };
  for (const r of rows) n[r.reason] = (n[r.reason] || 0) + 1;
  return n;
};

// The month's days that had tasks, oldest first.
export const daysOf = (byDay: Record<string, DayCount> | undefined) =>
  Object.entries(byDay || {})
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([day, c]) => ({ day, due: c.due, late: c.late }));

const TZ = 5 * 3600e3;
const hm = (iso: string) => new Date(Date.parse(iso) + TZ).toISOString().slice(11, 16);
const dayOfIso = (iso: string) => new Date(Date.parse(iso) + TZ).toISOString().slice(0, 10);
const MONTHS = ["yan", "fev", "mar", "apr", "may", "iyun", "iyul", "avg", "sen", "okt", "noy", "dek"];
export const dayLabelShort = (day: string) => `${Number(day.slice(8, 10))}-${MONTHS[Number(day.slice(5, 7)) - 1] || ""}`;

export const spanLabel = (min: number) =>
  min < 60 ? `${min} daq` : min < 1440 ? `${Math.floor(min / 60)} soat${min % 60 ? ` ${min % 60} daq` : ""}` : `${Math.floor(min / 1440)} kun${Math.floor((min % 1440) / 60) ? ` ${Math.floor((min % 1440) / 60)} soat` : ""}`;

// The row's reason, in words.
export function reasonText(r: LateRow): string {
  const due = r.due_time ? `muddati ${r.due_time} edi` : "muddati shu kun edi";
  if (r.reason === "moved") return `kuni kelgach ${dayLabelShort(dayOfIso(r.at))} ${hm(r.at)} da ${dayLabelShort(r.due_date)}${r.due_time ? ` ${r.due_time}` : ""} ga surildi`;
  if (r.reason === "late_done") {
    const done = r.done_at ? (dayOfIso(r.done_at) === r.due_date ? `${hm(r.done_at)} da bajarildi` : `${dayLabelShort(dayOfIso(r.done_at))} ${hm(r.done_at)} da bajarildi`) : "kech bajarildi";
    return `${due} — ${done}${r.late_min !== null ? ` (${spanLabel(r.late_min)} kech)` : ""}`;
  }
  return `${due}, hali bajarilmagan${r.late_min !== null ? ` (${spanLabel(r.late_min)} o'tdi)` : ""}`;
}
