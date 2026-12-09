import { describe, expect, it } from "vitest";
import { createRequire } from "module";
import { ownerFixes, ownerFixText, freshSlot, ownersOf, shownTask } from "../src/lib/taskOwner";

const require = createRequire(import.meta.url);
const { tasksOffOwner } = require("../meta-webhook/erpTasks.js");

// 2026-12-08 12:00 Tashkent
const NOW = Date.parse("2026-12-08T12:00:00+05:00");
const task = (id: string, who: string, due_date: string, due_time = "10:00", extra = {}) =>
  ({ id, lead_id: "L1", type: "call", status: "open", assigned_to_email: who, assigned_to_name: who, due_date, due_time, ...extra }) as any;
const lead = { id: "L1", assigned_to_email: "nuriddin@x.uz", assigned_to_name: "Nuriddin", status: "accepted" };

describe("ownerFixes (lead card)", () => {
  const owner = { email: "nuriddin@x.uz", name: "Nuriddin" };

  it("LID-553: an old overdue task of the previous owner is cancelled when the owner has a task", () => {
    const f = ownerFixes(owner, [task("a", "muhammadali@x.uz", "2026-11-26"), task("b", "nuriddin@x.uz", "2026-12-09")], NOW);
    expect(f).toHaveLength(1);
    expect(f[0].kind).toBe("cancel");
    expect(f[0].patch).toMatchObject({ status: "done", cancelled: true, result: "Bekor: mas'ul o'zgardi" });
  });

  it("an overdue task moves to today 18:00 and is no longer late", () => {
    const f = ownerFixes(owner, [task("a", "muhammadali@x.uz", "2026-12-05", "10:00", { missed: "2026-12", missed_at: "x", late_alerted: "y" })], NOW);
    expect(f[0].kind).toBe("move");
    expect(f[0].patch).toMatchObject({ assigned_to_email: "nuriddin@x.uz", assigned_to_name: "Nuriddin", due_date: "2026-12-08", due_time: "18:00", missed: null, missed_at: null, late_alerted: null, reassigned_from: "muhammadali@x.uz" });
  });

  it("a future task keeps its time; unassigned tasks go too; own and closed ones stay", () => {
    const f = ownerFixes(owner, [task("a", "x@x.uz", "2026-12-10"), task("b", "", "2026-12-09"), task("c", "NURIDDIN@x.uz", "2026-12-01"), task("d", "x@x.uz", "2026-12-01", "10:00", { status: "done" })], NOW);
    expect(f.map((x) => x.task.id)).toEqual(["a", "b"]);
    expect(f[0].patch.due_date).toBeUndefined();
  });

  it("two overdue tasks and no own task: one moves, the other is cancelled", () => {
    const f = ownerFixes(owner, [task("a", "x@x.uz", "2026-12-01"), task("b", "y@x.uz", "2026-12-02")], NOW);
    expect(f.map((x) => x.kind)).toEqual(["move", "cancel"]);
  });

  it("after 18:00 the slot is tomorrow 10:00", () => {
    expect(freshSlot(Date.parse("2026-12-08T18:30:00+05:00"))).toEqual({ due_date: "2026-12-09", due_time: "10:00" });
  });

  it("text for the timeline", () => {
    const f = ownerFixes(owner, [task("a", "x@x.uz", "2026-12-01"), task("b", "y@x.uz", "2026-12-12")], NOW);
    expect(ownerFixText("Muhammadali", "Nuriddin", f)).toBe("Mas'ul o'zgardi: Muhammadali → Nuriddin, 2 ta zadacha o'tkazildi");
  });
});

describe("tasksOffOwner (server sweep) — same rule", () => {
  it("matches the client and skips lost leads and leads without an owner", () => {
    const tasks = [
      task("a", "muhammadali@x.uz", "2026-11-26"),
      task("b", "nuriddin@x.uz", "2026-12-09"),
      { ...task("c", "x@x.uz", "2026-12-01"), lead_id: "L2" },
      { ...task("d", "x@x.uz", "2026-12-01"), lead_id: "L3" },
      { ...task("e", "x@x.uz", "2026-12-01"), lead_id: "L4" },
    ];
    const leads = [lead, { id: "L2", assigned_to_email: "a@x.uz", assigned_to_name: "A", status: "lost" }, { id: "L3", assigned_to_email: "", status: "new" }, { id: "L4", assigned_to_email: "b@x.uz", assigned_to_name: "B", status: "accepted" }];
    const out = tasksOffOwner(tasks, leads, NOW);
    expect(out.map((f: any) => [f.task.id, f.kind])).toEqual([["a", "cancel"], ["e", "move"]]);
    expect(out[1].patch).toMatchObject({ assigned_to_email: "b@x.uz", due_date: "2026-12-08", due_time: "18:00", missed: null });
  });
});

describe("shownTask — the admin sees what the seller sees", () => {
  const owners = ownersOf([{ id: "L1", assigned_to_email: "Nuriddin@x.uz" }, { id: "L2", assigned_to_email: "" }]);
  it("hides an open task on an owned lead held by nobody or someone else (LID-1064)", () => {
    expect(shownTask({ lead_id: "L1", status: "open", assigned_to_email: "" }, owners)).toBe(false);
    expect(shownTask({ lead_id: "L1", status: "open", assigned_to_email: "m@x.uz" }, owners)).toBe(false);
    expect(shownTask({ lead_id: "L1", status: "open", assigned_to_email: "nuriddin@x.uz" }, owners)).toBe(true);
  });
  it("keeps done tasks, and every task of a lead with no mas'ul", () => {
    expect(shownTask({ lead_id: "L1", status: "done", assigned_to_email: "" }, owners)).toBe(true);
    expect(shownTask({ lead_id: "L2", status: "open", assigned_to_email: "" }, owners)).toBe(true);
    expect(shownTask({ lead_id: "L9", status: "open", assigned_to_email: "" }, owners)).toBe(true);
  });
});
