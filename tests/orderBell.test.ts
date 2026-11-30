import { describe, expect, it } from "vitest";
import { bellManagers, bellSince, bellSummary, bellTime, shortSum, todayRows, unseenCount, type BellRow } from "../src/lib/orderBell";

const now = Date.parse("2026-11-30T15:00:00+05:00");
const row = (id: string, at: string, manager: string, total: number, by = "x@vp.uz"): BellRow => ({
  id, created_at: at, manager_name: manager, total, created_by_email: by, created_by_name: "", customer: "C", order_numbers: [], order_id: id,
});

describe("order bell", () => {
  const rows = [
    row("a", "2026-11-30T04:10:00Z", "Nuriddin", 3_600_000), // 09:10 today
    row("b", "2026-11-30T07:41:00Z", "Muhammadiyor", 1_350_000, "me@vp.uz"), // 12:41 today, mine
    row("c", "2026-11-29T18:30:00Z", "Nuriddin", 900_000), // 23:30 yesterday
    row("d", "2026-11-29T19:30:00Z", "Muhammadiyor", 2_000_000), // 00:30 today
  ];
  it("today in Tashkent, newest first", () => {
    expect(todayRows(rows, now).map((r) => r.id)).toEqual(["b", "a", "d"]);
  });
  it("summary and managers", () => {
    const t = todayRows(rows, now);
    expect(bellSummary(t)).toEqual({ count: 3, total: 6_950_000 });
    expect(bellManagers(t)).toEqual(["Muhammadiyor", "Nuriddin"]);
  });
  it("unseen leaves out my own and the seen ones", () => {
    const t = todayRows(rows, now);
    expect(unseenCount(t, new Set(), "ME@vp.uz")).toBe(2);
    expect(unseenCount(t, new Set(["a"]), "me@vp.uz")).toBe(1);
  });
  it("listens from before midnight", () => {
    expect(bellSince(now)).toBe("2026-11-29T13:00:00.000Z");
  });
  it("formats", () => {
    expect(bellTime("2026-11-30T07:41:00Z")).toBe("12:41");
    expect(shortSum(3_600_000)).toBe("3,6 mln");
    expect(shortSum(850_000)).toBe("850 ming");
    expect(shortSum(14_250_000)).toBe("14,3 mln");
  });
});
