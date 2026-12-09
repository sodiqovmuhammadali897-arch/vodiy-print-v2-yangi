// A lead's open tasks always belong to the lead's mas'ul (2026-12-08). The
// same rule as meta-webhook/erpTasks.js tasksOffOwner, for one lead: an open
// task held by someone else (or nobody) moves to the owner — an overdue one to
// today 18:00 (tomorrow 10:00 after 18:00), not late for the new owner — or,
// when it is overdue and the owner already has another open task on the
// lead, it is cancelled.
import type { LeadTask } from "./types";

export const OWNER_CANCEL = "Bekor: mas'ul o'zgardi";

type Owner = { email: string; name: string };
export type OwnerFix = { task: LeadTask; kind: "move" | "cancel"; patch: Record<string, unknown> };

const TZ = 5 * 3600e3;
const key = (e?: string | null) => String(e || "").trim().toLowerCase();
const dayOf = (ms: number) => new Date(ms + TZ).toISOString().slice(0, 10);
const hmOf = (ms: number) => new Date(ms + TZ).toISOString().slice(11, 16);
const nextDay = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
const dueAt = (t: Pick<LeadTask, "due_date" | "due_time">) =>
  Date.parse(`${t.due_date}T${/^\d{2}:\d{2}$/.test(t.due_time || "") ? t.due_time : "23:59"}:00+05:00`);

export function freshSlot(now: number): { due_date: string; due_time: string } {
  const today = dayOf(now);
  return hmOf(now) < "18:00" ? { due_date: today, due_time: "18:00" } : { due_date: nextDay(today), due_time: "10:00" };
}

export function ownerFixes(owner: Owner | null, tasks: LeadTask[], now = Date.now()): OwnerFix[] {
  const who = key(owner?.email);
  if (!owner || !who) return [];
  const open = tasks.filter((t) => t.status === "open" && !t.cancelled);
  let ownerHas = open.some((t) => key(t.assigned_to_email) === who);
  const at = new Date(now).toISOString();
  const out: OwnerFix[] = [];
  for (const t of open) {
    if (key(t.assigned_to_email) === who) continue;
    const overdue = !!t.due_date && dueAt(t) < now;
    if (overdue && ownerHas) {
      out.push({ task: t, kind: "cancel", patch: { status: "done", cancelled: true, completed_at: at, result: OWNER_CANCEL } });
      continue;
    }
    const patch: Record<string, unknown> = { assigned_to_email: owner.email, assigned_to_name: owner.name || owner.email, reassigned_from: t.assigned_to_email || "", reassigned_at: at };
    if (overdue) Object.assign(patch, freshSlot(now), { missed: null, missed_at: null, reminded: {}, late_alerted: null, late_kind: null });
    out.push({ task: t, kind: "move", patch });
    ownerHas = true;
  }
  return out;
}

export function ownerFixText(fromName: string, toName: string, fixes: OwnerFix[]): string {
  const moved = fixes.filter((f) => f.kind === "move").length;
  const cancelled = fixes.length - moved;
  const parts = [moved ? `${moved} ta zadacha o'tkazildi` : "", cancelled ? `${cancelled} ta eski zadacha bekor qilindi` : ""].filter(Boolean);
  return `Mas'ul o'zgardi: ${fromName || "—"} → ${toName}${parts.length ? `, ${parts.join(", ")}` : ""}`;
}

// What everyone sees (2026-12-09, the owner: «admin profilida muddati o'tganni
// xato ko'rsatyapsan, manager bajardi, ertagaga qo'ydi»): an open task on a
// lead that has a mas'ul shows only when the mas'ul holds it — the admin sees
// what the seller sees. Leads without a mas'ul show all their tasks; done
// tasks stay as history. `owners` = lead id → mas'ul e-mail ("" = nobody).
export function shownTask(t: Pick<LeadTask, "lead_id" | "status" | "assigned_to_email">, owners: Map<string, string>): boolean {
  if (t.status !== "open") return true;
  const owner = owners.get(t.lead_id);
  return !owner || key(t.assigned_to_email) === owner;
}

export const ownersOf = (leads: { id: string; assigned_to_email?: string | null }[]) => new Map(leads.map((l) => [l.id, key(l.assigned_to_email)]));
