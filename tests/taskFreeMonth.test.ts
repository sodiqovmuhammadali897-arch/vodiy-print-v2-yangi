import { describe, expect, it } from "vitest";
import { computeKpi, countedTaskPct, DEFAULT_SALES_KPI, isTaskFreeMonth } from "../src/lib/salesKpi";

describe("task-free months", () => {
  it("November 2026 is exempt by default: tasks count as 100%", () => {
    expect(isTaskFreeMonth("2026-11", DEFAULT_SALES_KPI)).toBe(true);
    expect(countedTaskPct("2026-11", 42, DEFAULT_SALES_KPI)).toBe(100);
    expect(countedTaskPct("2026-11", null, DEFAULT_SALES_KPI)).toBe(100);
  });
  it("other months keep the real %", () => {
    expect(countedTaskPct("2026-12", 42, DEFAULT_SALES_KPI)).toBe(42);
    expect(countedTaskPct("2026-10", undefined, DEFAULT_SALES_KPI)).toBeNull();
  });
  it("the saved setting wins over the default", () => {
    expect(countedTaskPct("2026-11", 42, { task_free_months: [] })).toBe(42);
  });
  it("the collect bonus then depends on attendance only", () => {
    const r = computeKpi({ sales: 10_000_000, collected: 5_000_000, rates: { plan: 0, sales_rate: 7.5, collect_rate: 2 }, threshold: 80, attendancePct: 90, attendanceLinked: true, amoPct: countedTaskPct("2026-11", 35, DEFAULT_SALES_KPI) });
    expect(r.eligible).toBe(true);
    expect(r.payout).toBe(850_000);
  });
});
