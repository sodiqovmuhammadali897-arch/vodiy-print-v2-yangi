import { describe, expect, it } from "vitest";
import { isSeller, positionLabel } from "../src/lib/staffPosition";

describe("staff position", () => {
  it("a set position decides", () => {
    expect(isSeller({ position: "sales" })).toBe(true);
    expect(isSeller({ position: "production", report_manager_id: "m1", permissions: { leads: { edit: true } } })).toBe(false);
    expect(isSeller({ position: "other", permissions: { leads: { edit: true } } })).toBe(false);
  });
  it("no position: the old rule", () => {
    expect(isSeller({ report_manager_id: "m1" })).toBe(true);
    expect(isSeller({ permissions: { leads: { edit: true } } })).toBe(true);
    expect(isSeller({ permissions: { leads: { edit: false } } })).toBe(false);
  });
  it("labels", () => {
    expect(positionLabel("production")).toBe("Ishlab chiqarish menejeri");
    expect(positionLabel(undefined)).toBe("");
  });
});
