import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime } from "../src/lib/format";

describe("dates in Tashkent time on any computer", () => {
  it("a call at 09:35 Tashkent (04:35 UTC) reads 09:35", () => {
    expect(formatDateTime("2026-12-12T04:35:00.000Z")).toBe("12.12.2026 09:35");
  });
  it("late evening UTC is already the next day in Tashkent", () => {
    expect(formatDateTime("2026-12-11T20:10:00.000Z")).toBe("12.12.2026 01:10");
    expect(formatDate("2026-12-11T20:10:00.000Z")).toBe("12.12.2026");
  });
  it("a plain date stays that day", () => {
    expect(formatDate("2026-12-12")).toBe("12.12.2026");
  });
});
