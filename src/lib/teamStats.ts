// Managerlar statistikasi — who sees which rows (2026-12-11, the owner:
// «tepaga tumbler qo'y: umumiy belgilasam managerlarga umumiy ko'rinsin,
// o'chirsam faqat o'ziniki»). crm_settings/main.team_stats_public — true:
// sellers see the whole team, false (default): only their own row. The
// owner always sees everyone. Managers with no plan and no sales this month
// (e.g. Jamila) are left out.
import type { Manager, Order } from "./types";

export type TeamRow = { manager: Manager; revenue: number; progress: number };

const key = (s: string | null | undefined) => String(s || "").trim().toLowerCase();

export function teamRows(managers: Manager[], orders: Pick<Order, "manager_name" | "total_amount">[]): TeamRow[] {
  const totals = new Map<string, number>();
  for (const o of orders) {
    const k = key(o.manager_name);
    if (k) totals.set(k, (totals.get(k) || 0) + Number(o.total_amount || 0));
  }
  return managers
    .map((m) => {
      const revenue = totals.get(key(m.name)) || 0;
      const plan = Number(m.monthly_plan) || 0;
      return { manager: m, revenue, progress: plan > 0 ? (revenue / plan) * 100 : 0 };
    })
    .filter((r) => (Number(r.manager.monthly_plan) || 0) > 0 || r.revenue > 0)
    .sort((a, b) => b.progress - a.progress);
}

export function shownRows(rows: TeamRow[], { owner, isPublic, myId }: { owner: boolean; isPublic: boolean; myId: string | null }): TeamRow[] {
  if (owner || isPublic) return rows;
  return rows.filter((r) => myId && r.manager.id === myId);
}
