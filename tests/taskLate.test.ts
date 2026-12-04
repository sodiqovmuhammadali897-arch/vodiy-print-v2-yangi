import { describe, expect, it } from "vitest";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { lateEvents, impact, texts } = require("../meta-webhook/taskLate.js");
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { lateRow, computeErpTasks } = require("../meta-webhook/erpTasks.js");

const at = (s: string) => Date.parse(`${s}+05:00`);
const now = at("2026-12-04T10:35:00");
const task = (o: Record<string, unknown>) => ({ id: "t1", lead_id: "L1", assigned_to_email: "m@vp.uz", due_date: "2026-12-04", due_time: "10:00", status: "open", type: "call", ...o });

describe("late task alerts", () => {
  it("an open task 30 minutes past its time, once and only while fresh", () => {
    expect(lateEvents({ open: [task({})] }, now).map((e: { kind: string }) => e.kind)).toEqual(["open"]);
    expect(lateEvents({ open: [task({ late_alerted: "x" })] }, now)).toEqual([]);
    expect(lateEvents({ open: [task({})] }, at("2026-12-04T10:20:00"))).toEqual([]); // not 30 min yet
    expect(lateEvents({ open: [task({})] }, at("2026-12-04T11:10:00"))).toEqual([]); // too old — a restart sends nothing old
  });
  it("moved after its day came, and done late", () => {
    const moved = task({ due_date: "2026-12-05", missed: "2026-12", missed_at: new Date(now - 5 * 60e3).toISOString() });
    const done = task({ id: "t2", status: "done", completed_at: new Date(now - 2 * 60e3).toISOString() });
    const onTime = task({ id: "t3", status: "done", due_time: "10:40", completed_at: new Date(now - 2 * 60e3).toISOString() });
    const closed = task({ id: "t4", status: "done", completed_at: new Date(now - 60e3).toISOString(), result: "Lid yo'qotildi" });
    expect(lateEvents({ moved: [moved], done: [done, onTime, closed] }, now).map((e: { kind: string }) => e.kind)).toEqual(["moved", "late_done"]);
  });
  it("impact: before → after and how many on time bring it back", () => {
    expect(impact({ due: 62, on_time: 49, late: 13 }, 80)).toMatchObject({ need: 3, late: 13 });
    const im = impact({ due: 62, on_time: 49, late: 13 }, 80);
    expect(Math.round(im.after)).toBe(79);
    expect(Math.round(im.before)).toBe(80);
    expect(impact({ due: 10, on_time: 9, late: 1 }, 80).need).toBe(0);
  });
  it("the seller's message says the % and the locked bonus", () => {
    const ev = { task: task({}), kind: "open", at: now };
    const lead = { lead_number: "LID-735", brand: "Melitto shoes" };
    const m = texts(ev, { lead, label: "📞 Qo'ng'iroq qilish", im: impact({ due: 62, on_time: 49, late: 13 }, 80), threshold: 80, bonus: 380000, free: false, todayLate: 2, name: "Muhammadiyor" }, now);
    expect(m.seller).toContain("vazifalar foizi tushdi");
    expect(m.seller).toContain("80,3% → 79%");
    expect(m.seller).toContain("380 000 so'm qulflandi");
    expect(m.seller).toContain("keyingi 3 ta");
    expect(m.owner).toContain("Muhammadiyor — zadacha kechikdi");
    expect(m.owner).toContain("80% dan pastga tushdi");
    const free = texts(ev, { lead, label: "📞", im: impact({ due: 62, on_time: 49, late: 13 }, 80), threshold: 80, bonus: 1, free: true, todayLate: 1, name: "M" }, now);
    expect(free.seller).toContain("istisno");
    expect(free.seller).not.toContain("qulf");
  });
});

describe("why the task % is what it is (KPI card)", () => {
  it("lateRow gives the reason and how late", () => {
    const due = at("2026-12-03T15:00:00");
    const r = lateRow(task({ due_date: "2026-12-03", due_time: "15:00", status: "done", completed_at: new Date(at("2026-12-03T17:25:00")).toISOString() }), { lead_number: "LID-813", brand: "Stroy mir" }, due, now);
    expect(r).toMatchObject({ reason: "late_done", late_min: 145, lead: "LID-813 · Stroy mir" });
  });
  it("computeErpTasks keeps the late list and the days", () => {
    const tasks = [
      task({ id: "a", due_date: "2026-12-03", status: "done", completed_at: new Date(at("2026-12-03T09:59:00")).toISOString() }),
      task({ id: "b", due_date: "2026-12-03", status: "done", completed_at: new Date(at("2026-12-03T12:00:00")).toISOString() }),
      task({ id: "c", due_date: "2026-12-04", due_time: "09:00" }),
    ];
    const s = computeErpTasks("2026-12", { tasks, leads: [{ id: "L1", lead_number: "LID-1", brand: "B", status: "accepted", created_at: "2026-12-01" }], now }).get("m@vp.uz");
    expect(s).toMatchObject({ due: 3, on_time: 1, late: 2 });
    expect(s.late_list.map((r: { id: string; reason: string }) => `${r.id}:${r.reason}`)).toEqual(["c:open", "b:late_done"]);
    expect(s.by_day).toEqual({ "2026-12-03": { due: 2, late: 1 }, "2026-12-04": { due: 1, late: 1 } });
  });
});

describe("taskWhy (app)", async () => {
  const w = await import("../src/lib/taskWhy");
  it("on-time tasks needed", () => {
    expect(w.onTimeToReach(62, 49, 80)).toBe(3);
    expect(w.onTimeToReach(10, 9, 80)).toBe(0);
  });
  it("reason texts", () => {
    expect(w.reasonText({ id: "1", lead_id: "", lead: "", type: "call", due_date: "2026-12-03", due_time: "15:00", reason: "late_done", at: "2026-12-03T10:00:00.000Z", done_at: "2026-12-03T12:25:00.000Z", late_min: 145 })).toBe("muddati 15:00 edi — 17:25 da bajarildi (2 soat 25 daq kech)");
    expect(w.reasonText({ id: "1", lead_id: "", lead: "", type: "call", due_date: "2026-12-04", due_time: "10:00", reason: "open", at: "", done_at: null, late_min: 160 })).toBe("muddati 10:00 edi, hali bajarilmagan (2 soat 40 daq o'tdi)");
    expect(w.reasonText({ id: "1", lead_id: "", lead: "", type: "call", due_date: "2026-12-05", due_time: "10:00", reason: "moved", at: "2026-12-04T06:30:00.000Z", done_at: null, late_min: null })).toBe("kuni kelgach 4-dek 11:30 da 5-dek 10:00 ga surildi");
  });
  it("days and counts", () => {
    expect(w.daysOf({ "2026-12-02": { due: 3, late: 1 }, "2026-12-01": { due: 2, late: 0 } }).map((d) => d.day)).toEqual(["2026-12-01", "2026-12-02"]);
  });
});
